-- 02_facts_partitioned.sql
-- Two Fact Tables Partitioned Monthly from 2024-11-01 to 2026-10-31 + DEFAULT Partitions

BEGIN;

-- 1. fact_match (Grain: exactly one row per match)
CREATE TABLE IF NOT EXISTS fact_match (
    match_id BIGINT NOT NULL,
    match_ts TIMESTAMP NOT NULL,
    time_key BIGINT NOT NULL REFERENCES dim_time(time_key),
    tournament_key INTEGER NOT NULL REFERENCES dim_tournament(tournament_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    map_key INTEGER NOT NULL REFERENCES dim_map(map_key),
    team1_key INTEGER NOT NULL REFERENCES dim_team(team_key),
    team2_key INTEGER NOT NULL REFERENCES dim_team(team_key),
    winner_team_key INTEGER NOT NULL REFERENCES dim_team(team_key),
    team1_score SMALLINT NOT NULL CHECK (team1_score >= 0),
    team2_score SMALLINT NOT NULL CHECK (team2_score >= 0),
    total_rounds SMALLINT NOT NULL CHECK (total_rounds > 0),
    duration_min NUMERIC(6,2) NOT NULL CHECK (duration_min > 0),
    stage VARCHAR(15) NOT NULL CHECK (stage IN ('Group', 'Playoff', 'Final')),
    load_batch_id UUID,
    PRIMARY KEY (match_id, match_ts),
    CHECK (team1_key <> team2_key),
    CHECK (team1_score <> team2_score),
    CHECK (total_rounds = team1_score + team2_score),
    CHECK (
        (winner_team_key = team1_key AND team1_score > team2_score) OR
        (winner_team_key = team2_key AND team2_score > team1_score)
    )
) PARTITION BY RANGE (match_ts);

-- 2. fact_player_performance (Grain: exactly one row per player per match, 10 per 5v5 match)
CREATE TABLE IF NOT EXISTS fact_player_performance (
    perf_id BIGINT GENERATED ALWAYS AS IDENTITY,
    match_id BIGINT NOT NULL,
    match_ts TIMESTAMP NOT NULL,
    time_key BIGINT NOT NULL REFERENCES dim_time(time_key),
    player_key INTEGER NOT NULL REFERENCES dim_player(player_key),
    team_key INTEGER NOT NULL REFERENCES dim_team(team_key),
    game_key INTEGER NOT NULL REFERENCES dim_game(game_key),
    map_key INTEGER NOT NULL REFERENCES dim_map(map_key),
    tournament_key INTEGER NOT NULL REFERENCES dim_tournament(tournament_key),
    kills SMALLINT NOT NULL CHECK (kills >= 0),
    deaths SMALLINT NOT NULL CHECK (deaths >= 0),
    assists SMALLINT NOT NULL CHECK (assists >= 0),
    headshots SMALLINT NOT NULL CHECK (headshots >= 0 AND headshots <= kills),
    damage INTEGER NOT NULL CHECK (damage >= 0),
    score INTEGER NOT NULL CHECK (score >= 0),
    rounds_played SMALLINT NOT NULL CHECK (rounds_played > 0),
    rating NUMERIC(6,2) NOT NULL,
    expected_win_prob NUMERIC(5,4) NOT NULL CHECK (expected_win_prob >= 0 AND expected_win_prob <= 1),
    rank_points_delta SMALLINT NOT NULL,
    is_mvp BOOLEAN NOT NULL DEFAULT FALSE,
    result CHAR(1) NOT NULL CHECK (result IN ('W', 'L')),
    load_batch_id UUID,
    PRIMARY KEY (perf_id, match_ts),
    UNIQUE (match_id, match_ts, player_key)
) PARTITION BY RANGE (match_ts);

-- 3. Monthly Partitions for fact_match (24 calendar months: 2024-11 through 2026-10)
CREATE TABLE IF NOT EXISTS fact_match_2024_11 PARTITION OF fact_match FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');
CREATE TABLE IF NOT EXISTS fact_match_2024_12 PARTITION OF fact_match FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_01 PARTITION OF fact_match FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_02 PARTITION OF fact_match FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_03 PARTITION OF fact_match FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_04 PARTITION OF fact_match FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_05 PARTITION OF fact_match FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_06 PARTITION OF fact_match FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_07 PARTITION OF fact_match FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_08 PARTITION OF fact_match FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_09 PARTITION OF fact_match FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_10 PARTITION OF fact_match FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_11 PARTITION OF fact_match FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE IF NOT EXISTS fact_match_2025_12 PARTITION OF fact_match FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_01 PARTITION OF fact_match FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_02 PARTITION OF fact_match FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_03 PARTITION OF fact_match FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_04 PARTITION OF fact_match FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_05 PARTITION OF fact_match FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_06 PARTITION OF fact_match FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_07 PARTITION OF fact_match FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_08 PARTITION OF fact_match FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_09 PARTITION OF fact_match FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE IF NOT EXISTS fact_match_2026_10 PARTITION OF fact_match FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE IF NOT EXISTS fact_match_default PARTITION OF fact_match DEFAULT;

-- 4. Monthly Partitions for fact_player_performance
CREATE TABLE IF NOT EXISTS fact_player_performance_2024_11 PARTITION OF fact_player_performance FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2024_12 PARTITION OF fact_player_performance FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_01 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_02 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_03 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_04 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_05 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_06 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_07 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_08 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_09 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_10 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_11 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2025_12 PARTITION OF fact_player_performance FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_01 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_02 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_03 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_04 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_05 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_06 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_07 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_08 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_09 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_2026_10 PARTITION OF fact_player_performance FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE IF NOT EXISTS fact_player_performance_default PARTITION OF fact_player_performance DEFAULT;

COMMIT;
