-- 05_indexes.sql
-- Performance and Covering Indexes for Esports Analytics DWH

BEGIN;

-- B-Tree indexes on Fact Tables
CREATE INDEX IF NOT EXISTS idx_perf_player_game_ts ON fact_player_performance(player_key, game_key, match_ts DESC);
CREATE INDEX IF NOT EXISTS idx_perf_team ON fact_player_performance(team_key);
CREATE INDEX IF NOT EXISTS idx_perf_game ON fact_player_performance(game_key);
CREATE INDEX IF NOT EXISTS idx_match_map_game_ts ON fact_match(game_key, map_key, match_ts);
CREATE INDEX IF NOT EXISTS idx_match_tournament ON fact_match(tournament_key);

-- BRIN indexes on timestamp-ordered Fact Tables
CREATE INDEX IF NOT EXISTS idx_perf_brin_ts ON fact_player_performance USING BRIN(match_ts);
CREATE INDEX IF NOT EXISTS idx_match_brin_ts ON fact_match USING BRIN(match_ts);

-- Hash index on gamer_tag
CREATE INDEX IF NOT EXISTS idx_player_tag_hash ON dim_player USING HASH(gamer_tag);

-- Partial index for outlier ratings
CREATE INDEX IF NOT EXISTS idx_perf_rating_outliers ON fact_player_performance(rating) WHERE rating > 2.0;

-- Covering index with INCLUDE clause
CREATE INDEX IF NOT EXISTS idx_perf_game_cover ON fact_player_performance(game_key) INCLUDE (rating, kills);

-- GIN index on match_events JSONB
CREATE INDEX IF NOT EXISTS idx_events_gin ON match_events USING GIN(events);

-- Rank and Alert lookup indexes
CREATE INDEX IF NOT EXISTS idx_rank_as_of ON player_rank_history(player_key, game_key, valid_from DESC);
CREATE INDEX IF NOT EXISTS idx_alert_unreviewed ON suspicious_activity_log(game_key, match_ts DESC) WHERE reviewed = FALSE;

COMMIT;
