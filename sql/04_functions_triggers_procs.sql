-- 04_functions_triggers_procs.sql
-- Core SQL Functions, Rating Calculation, Triggers, Ranks, Alerts, Procedures

-- 1. Immutable Player Rating Function
CREATE OR REPLACE FUNCTION fn_player_rating(
    p_kills INTEGER,
    p_deaths INTEGER,
    p_assists INTEGER,
    p_damage INTEGER,
    p_rounds INTEGER
)
RETURNS NUMERIC LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    kpr NUMERIC;
    dpr NUMERIC;
    apr NUMERIC;
    adr NUMERIC;
BEGIN
    IF p_rounds IS NULL OR p_rounds <= 0 THEN
        RETURN 0.00;
    END IF;
    kpr := p_kills::NUMERIC / p_rounds;
    dpr := GREATEST(p_deaths::NUMERIC / p_rounds, 0.1);
    apr := p_assists::NUMERIC / p_rounds;
    adr := p_damage::NUMERIC / p_rounds;
    RETURN ROUND(
        0.35 * (kpr / 0.70) +
        0.15 * (apr / 0.25) +
        0.30 * (adr / 75.0) +
        0.20 * (0.70 / dpr),
        2
    );
END;
$$;

-- 2. Rank Tier Classifier
CREATE OR REPLACE FUNCTION fn_rank_tier(pts INTEGER)
RETURNS VARCHAR LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN pts < 1000 THEN 'Bronze'
        WHEN pts < 1400 THEN 'Silver'
        WHEN pts < 1800 THEN 'Gold'
        WHEN pts < 2200 THEN 'Platinum'
        WHEN pts < 2600 THEN 'Diamond'
        ELSE 'Immortal'
    END::VARCHAR;
$$;

-- 3. BEFORE INSERT Trigger on fact_player_performance (Compute Rating, Time Key, Delta)
CREATE OR REPLACE FUNCTION trg_set_performance_derived()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.rating := fn_player_rating(NEW.kills, NEW.deaths, NEW.assists, NEW.damage, NEW.rounds_played);
    NEW.time_key := to_char(NEW.match_ts, 'YYYYMMDDHH24')::BIGINT;
    NEW.rank_points_delta := round(25.0 * ((CASE WHEN NEW.result = 'W' THEN 1 ELSE 0 END)::NUMERIC - NEW.expected_win_prob))::SMALLINT;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_perf_before_insert ON fact_player_performance;
CREATE TRIGGER trg_perf_before_insert
BEFORE INSERT ON fact_player_performance
FOR EACH ROW
EXECUTE FUNCTION trg_set_performance_derived();

-- 4. Transactional Rank Update Procedure
CREATE OR REPLACE PROCEDURE sp_update_rank(
    p_player INTEGER,
    p_game INTEGER,
    p_match BIGINT,
    p_ts TIMESTAMP,
    p_change INTEGER
)
LANGUAGE plpgsql AS $$
DECLARE
    v_current player_rank_current%ROWTYPE;
    v_initial INTEGER;
    v_new INTEGER;
    v_dataset_start TIMESTAMP := TIMESTAMP '2024-11-01 00:00:00';
BEGIN
    -- Advisory xact lock per player-game to serialize updates
    PERFORM pg_advisory_xact_lock(p_player, p_game);

    -- Idempotent check
    IF EXISTS (
        SELECT 1 FROM rank_event_ledger
        WHERE player_key = p_player AND game_key = p_game AND match_id = p_match
    ) THEN
        RETURN;
    END IF;

    SELECT * INTO v_current FROM player_rank_current
    WHERE player_key = p_player AND game_key = p_game FOR UPDATE;

    IF FOUND THEN
        IF v_current.last_match_ts IS NOT NULL AND p_ts <= v_current.last_match_ts THEN
            RAISE EXCEPTION 'Retroactive rank event: player % game % event_ts % <= last_match_ts %',
                p_player, p_game, p_ts, v_current.last_match_ts;
        END IF;

        -- Close previous open history interval
        UPDATE player_rank_history
        SET valid_to = p_ts
        WHERE player_key = p_player AND game_key = p_game AND valid_to IS NULL;

        v_new := v_current.rating_points + p_change;
    ELSE
        SELECT initial_rank_points INTO v_initial FROM dim_player WHERE player_key = p_player;
        IF v_initial IS NULL THEN
            v_initial := 1500;
        END IF;

        IF p_ts < v_dataset_start THEN
            RAISE EXCEPTION 'Rank event before dataset start: %', p_ts;
        END IF;

        -- Record initial baseline interval if event occurs after dataset start
        IF p_ts > v_dataset_start THEN
            INSERT INTO player_rank_history(player_key, game_key, rank_tier, rating_points, valid_from, valid_to)
            VALUES (p_player, p_game, fn_rank_tier(v_initial), v_initial, v_dataset_start, p_ts);
        END IF;

        v_new := v_initial + p_change;
    END IF;

    -- Insert new history row (creates new interval for every points change)
    INSERT INTO player_rank_history(player_key, game_key, rank_tier, rating_points, valid_from, valid_to)
    VALUES (p_player, p_game, fn_rank_tier(v_new), v_new, p_ts, NULL);

    -- Upsert current state
    INSERT INTO player_rank_current(player_key, game_key, rating_points, rank_tier, last_match_ts, last_match_id)
    VALUES (p_player, p_game, v_new, fn_rank_tier(v_new), p_ts, p_match)
    ON CONFLICT (player_key, game_key) DO UPDATE
        SET rating_points = EXCLUDED.rating_points,
            rank_tier = EXCLUDED.rank_tier,
            last_match_ts = EXCLUDED.last_match_ts,
            last_match_id = EXCLUDED.last_match_id;

    -- Record in event ledger
    INSERT INTO rank_event_ledger(player_key, game_key, match_id, match_ts, points_change)
    VALUES (p_player, p_game, p_match, p_ts, p_change);
END;
$$;

-- 5. AFTER INSERT Trigger to Apply Rank Update
CREATE OR REPLACE FUNCTION trg_apply_rank()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    CALL sp_update_rank(NEW.player_key, NEW.game_key, NEW.match_id, NEW.match_ts, NEW.rank_points_delta);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_perf_after_10_rank ON fact_player_performance;
CREATE TRIGGER trg_perf_after_10_rank
AFTER INSERT ON fact_player_performance
FOR EACH ROW
EXECUTE FUNCTION trg_apply_rank();

-- 6. AFTER INSERT Trigger to Detect Suspicious Activity & Flag Player
CREATE OR REPLACE FUNCTION trg_detect_suspicious()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_hs NUMERIC;
    v_codes TEXT;
    v_n INTEGER;
BEGIN
    v_hs := CASE WHEN NEW.kills = 0 THEN 0 ELSE NEW.headshots::NUMERIC / NEW.kills END;

    IF (v_hs > 0.75 AND NEW.kills >= 15) OR NEW.rating > 2.50 THEN
        v_codes := concat_ws(',',
            CASE WHEN v_hs > 0.75 AND NEW.kills >= 15 THEN 'HIGH_HEADSHOT_RATE' ELSE NULL END,
            CASE WHEN NEW.rating > 2.50 THEN 'EXTREME_RATING' ELSE NULL END
        );

        INSERT INTO suspicious_activity_log
            (player_key, game_key, match_id, match_ts, reason_code, reason, hs_ratio, rating)
        VALUES (
            NEW.player_key, NEW.game_key, NEW.match_id, NEW.match_ts, v_codes,
            format('HS ratio %s; rating %s', round(v_hs, 2), NEW.rating),
            v_hs, NEW.rating
        )
        ON CONFLICT (player_key, game_key, match_id) DO NOTHING;

        -- Check last 10 player-game matches including current match
        WITH last_ten AS (
            SELECT match_id FROM fact_player_performance
            WHERE player_key = NEW.player_key AND game_key = NEW.game_key
              AND match_ts <= NEW.match_ts
            ORDER BY match_ts DESC, match_id DESC
            LIMIT 10
        )
        SELECT COUNT(*) INTO v_n
        FROM suspicious_activity_log a
        JOIN last_ten x ON x.match_id = a.match_id
        WHERE a.player_key = NEW.player_key AND a.game_key = NEW.game_key;

        IF v_n >= 3 THEN
            UPDATE dim_player SET is_flagged = TRUE WHERE player_key = NEW.player_key;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_perf_after_20_alert ON fact_player_performance;
CREATE TRIGGER trg_perf_after_20_alert
AFTER INSERT ON fact_player_performance
FOR EACH ROW
EXECUTE FUNCTION trg_detect_suspicious();

-- 6b. Review an alert and append its audit record in one transaction
CREATE OR REPLACE PROCEDURE sp_review_alert(
    p_alert_id BIGINT,
    p_actor VARCHAR,
    p_action VARCHAR,
    p_note TEXT
)
LANGUAGE plpgsql AS $$
DECLARE
    v_old BOOLEAN;
BEGIN
    SELECT reviewed INTO v_old FROM suspicious_activity_log WHERE alert_id = p_alert_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Alert % not found', p_alert_id;
    END IF;

    UPDATE suspicious_activity_log
    SET reviewed = TRUE, reviewed_at = clock_timestamp(), review_note = format('[%s] %s', p_action, COALESCE(p_note, ''))
    WHERE alert_id = p_alert_id;

    INSERT INTO alert_review_audit (alert_id, action, old_reviewed, new_reviewed, note, actor)
    VALUES (p_alert_id, p_action, v_old, TRUE, p_note, p_actor);
END;
$$;

-- 7. Temporal As-Of Query Function
CREATE OR REPLACE FUNCTION fn_player_rank_as_of(p_player INTEGER, p_game INTEGER, p_at TIMESTAMP)
RETURNS TABLE (
    rank_tier VARCHAR,
    rating_points INTEGER,
    valid_from TIMESTAMP,
    valid_to TIMESTAMP
)
LANGUAGE sql STABLE AS $$
    SELECT h.rank_tier, h.rating_points, h.valid_from, h.valid_to
    FROM player_rank_history h
    WHERE h.player_key = p_player AND h.game_key = p_game
      AND h.valid_from <= p_at
      AND (h.valid_to IS NULL OR p_at < h.valid_to)
    ORDER BY h.valid_from DESC
    LIMIT 1;
$$;

-- 8. Stored Routine: sp_player_report
CREATE OR REPLACE FUNCTION sp_player_report(p_player_key INTEGER)
RETURNS TABLE (
    game_key INTEGER,
    game_name VARCHAR,
    total_matches BIGINT,
    avg_rating NUMERIC,
    avg_kpr NUMERIC,
    avg_adr NUMERIC,
    best_map VARCHAR,
    recent_form_10 NUMERIC,
    current_tier VARCHAR,
    current_points INTEGER
)
LANGUAGE plpgsql STABLE AS $$
BEGIN
    RETURN QUERY
    WITH player_games AS (
        SELECT DISTINCT f.game_key FROM fact_player_performance f WHERE f.player_key = p_player_key
    ),
    game_stats AS (
        SELECT
            f.game_key,
            COUNT(*) AS total_matches,
            ROUND(AVG(f.rating), 2) AS avg_rating,
            ROUND(SUM(f.kills)::NUMERIC / NULLIF(SUM(f.rounds_played), 0), 2) AS avg_kpr,
            ROUND(SUM(f.damage)::NUMERIC / NULLIF(SUM(f.rounds_played), 0), 2) AS avg_adr
        FROM fact_player_performance f
        WHERE f.player_key = p_player_key
        GROUP BY f.game_key
    ),
    best_maps AS (
        SELECT DISTINCT ON (f.game_key)
            f.game_key,
            m.map_name
        FROM fact_player_performance f
        JOIN dim_map m ON m.map_key = f.map_key
        WHERE f.player_key = p_player_key
        GROUP BY f.game_key, m.map_name
        ORDER BY f.game_key, AVG(f.rating) DESC
    ),
    recent_form AS (
        SELECT
            sub.game_key,
            ROUND(AVG(sub.rating), 2) AS form_10
        FROM (
            SELECT f.game_key, f.rating,
                   ROW_NUMBER() OVER (PARTITION BY f.game_key ORDER BY f.match_ts DESC, f.match_id DESC) as rn
            FROM fact_player_performance f
            WHERE f.player_key = p_player_key
        ) sub
        WHERE sub.rn <= 10
        GROUP BY sub.game_key
    )
    SELECT
        g.game_key,
        g.game_name,
        COALESCE(gs.total_matches, 0),
        COALESCE(gs.avg_rating, 0.00),
        COALESCE(gs.avg_kpr, 0.00),
        COALESCE(gs.avg_adr, 0.00),
        COALESCE(bm.map_name, 'N/A'::VARCHAR),
        COALESCE(rf.form_10, 0.00),
        COALESCE(rc.rank_tier, 'Unranked'::VARCHAR),
        COALESCE(rc.rating_points, 1500)
    FROM player_games pg
    JOIN dim_game g ON g.game_key = pg.game_key
    LEFT JOIN game_stats gs ON gs.game_key = g.game_key
    LEFT JOIN best_maps bm ON bm.game_key = g.game_key
    LEFT JOIN recent_form rf ON rf.game_key = g.game_key
    LEFT JOIN player_rank_current rc ON rc.player_key = p_player_key AND rc.game_key = g.game_key;
END;
$$;

-- 9. Stored Routine: sp_archive_old_partitions (Dry-Run by Default)
CREATE OR REPLACE FUNCTION sp_archive_old_partitions(
    p_cutoff DATE,
    p_dry_run BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
    table_name TEXT,
    partition_date TEXT,
    action TEXT
)
LANGUAGE plpgsql AS $$
DECLARE
    r RECORD;
    v_sql TEXT;
BEGIN
    FOR r IN (
        SELECT nmsp_parent.nspname AS parent_schema,
               parent.relname AS parent_name,
               child.relname AS partition_name
        FROM pg_inherits
        JOIN pg_class parent ON pg_inherits.inhparent = parent.oid
        JOIN pg_class child ON pg_inherits.inhrelid = child.oid
        JOIN pg_namespace nmsp_parent ON nmsp_parent.oid = parent.relnamespace
        WHERE parent.relname IN ('fact_match', 'fact_player_performance')
          AND child.relname ~ '_\d{4}_\d{2}$'
    ) LOOP
        -- Extract YYYY_MM from partition name
        DECLARE
            v_part_str TEXT := substring(r.partition_name from '\d{4}_\d{2}$');
            v_part_date DATE := to_date(v_part_str, 'YYYY_MM');
        BEGIN
            IF v_part_date < p_cutoff THEN
                IF p_dry_run THEN
                    table_name := r.partition_name;
                    partition_date := to_char(v_part_date, 'YYYY-MM');
                    action := 'WOULD_DETACH_DRY_RUN';
                    RETURN NEXT;
                ELSE
                    -- Safe detachment
                    v_sql := format('ALTER TABLE %I DETACH PARTITION %I CONCURRENTLY;', r.parent_name, r.partition_name);
                    -- In PL/pgSQL CONCURRENTLY is not allowed inside a function block; execute non-concurrently if executing
                    v_sql := format('ALTER TABLE %I DETACH PARTITION %I;', r.parent_name, r.partition_name);
                    EXECUTE v_sql;
                    table_name := r.partition_name;
                    partition_date := to_char(v_part_date, 'YYYY-MM');
                    action := 'DETACHED';
                    RETURN NEXT;
                END IF;
            END IF;
        END;
    END LOOP;
END;
$$;
