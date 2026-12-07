-- 03_temporal_and_support_tables.sql
-- Staging, Temporal Rank, Roster History, Anti-Cheat Log, JSONB Events

BEGIN;

CREATE TABLE IF NOT EXISTS etl_load_batches (
    batch_id UUID PRIMARY KEY,
    seed INTEGER NOT NULL,
    source_checksum TEXT NOT NULL UNIQUE,
    status VARCHAR(15) NOT NULL,
    inserted_matches INTEGER NOT NULL DEFAULT 0,
    inserted_perf INTEGER NOT NULL DEFAULT 0,
    rejected INTEGER NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS etl_rejects (
    reject_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_id UUID,
    source_table TEXT NOT NULL,
    source_key TEXT,
    field TEXT,
    reason TEXT NOT NULL,
    payload JSONB
);

CREATE TABLE IF NOT EXISTS stg_match (
    batch_id UUID NOT NULL,
    source_match_id BIGINT NOT NULL,
    payload JSONB NOT NULL,
    PRIMARY KEY (batch_id, source_match_id)
);

CREATE TABLE IF NOT EXISTS stg_performance (
    batch_id UUID NOT NULL,
    source_match_id BIGINT NOT NULL,
    source_player_key INTEGER NOT NULL,
    payload JSONB NOT NULL,
    PRIMARY KEY (batch_id, source_match_id, source_player_key)
);

CREATE TABLE IF NOT EXISTS player_roster_history (
    player_key INTEGER NOT NULL REFERENCES dim_player(player_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    team_key INTEGER NOT NULL REFERENCES dim_team(team_key),
    valid_from TIMESTAMP NOT NULL,
    valid_to TIMESTAMP,
    PRIMARY KEY (player_key, game_key, valid_from),
    CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE TABLE IF NOT EXISTS player_rank_current (
    player_key INTEGER NOT NULL REFERENCES dim_player(player_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    rating_points INTEGER NOT NULL,
    rank_tier VARCHAR(15) NOT NULL,
    last_match_ts TIMESTAMP,
    last_match_id BIGINT,
    PRIMARY KEY (player_key, game_key)
);

CREATE TABLE IF NOT EXISTS player_rank_history (
    player_key INTEGER NOT NULL REFERENCES dim_player(player_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    rank_tier VARCHAR(15) NOT NULL,
    rating_points INTEGER NOT NULL,
    valid_from TIMESTAMP NOT NULL,
    valid_to TIMESTAMP,
    PRIMARY KEY (player_key, game_key, valid_from),
    CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE TABLE IF NOT EXISTS rank_event_ledger (
    player_key INTEGER NOT NULL REFERENCES dim_player(player_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    match_id BIGINT NOT NULL,
    match_ts TIMESTAMP NOT NULL,
    points_change INTEGER NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (player_key, game_key, match_id)
);

CREATE TABLE IF NOT EXISTS suspicious_activity_log (
    alert_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    player_key INTEGER NOT NULL REFERENCES dim_player(player_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    match_id BIGINT NOT NULL,
    match_ts TIMESTAMP NOT NULL,
    reason_code TEXT NOT NULL,
    reason TEXT NOT NULL,
    hs_ratio NUMERIC(6,4) NOT NULL,
    rating NUMERIC(6,2) NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    reviewed BOOLEAN NOT NULL DEFAULT FALSE,
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    UNIQUE (player_key, game_key, match_id)
);

CREATE TABLE IF NOT EXISTS alert_review_audit (
    audit_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alert_id BIGINT NOT NULL REFERENCES suspicious_activity_log(alert_id),
    action VARCHAR(30) NOT NULL,
    old_reviewed BOOLEAN NOT NULL,
    new_reviewed BOOLEAN NOT NULL,
    note TEXT,
    acted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    actor VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS match_events (
    match_id BIGINT PRIMARY KEY,
    events JSONB NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

COMMIT;
