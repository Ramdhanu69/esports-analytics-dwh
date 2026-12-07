-- 08_performance_tests.sql
-- Physical Optimization Demonstrations & EXPLAIN ANALYZE Scripts
-- Run against populated esports_dwh database.

-- ============================================================================
-- 1. PARTITION PRUNING DEMONSTRATION
-- ============================================================================
-- When filtering by a single month (e.g., 2025-05), PostgreSQL planner prunes
-- 23 out of 24 monthly partitions, scanning only fact_player_performance_2025_05.

EXPLAIN (ANALYZE, BUFFERS)
SELECT
    COUNT(*) AS total_performances,
    ROUND(AVG(rating), 2) AS avg_rating
FROM fact_player_performance
WHERE match_ts >= '2025-05-01 00:00:00' AND match_ts < '2025-06-01 00:00:00';

-- Contrast: Unpruned cross-partition query scanning full 24 months
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    COUNT(*) AS total_performances,
    ROUND(AVG(rating), 2) AS avg_rating
FROM fact_player_performance
WHERE match_ts >= '2024-11-01 00:00:00' AND match_ts < '2026-11-01 00:00:00';


-- ============================================================================
-- 2. JSONB GIN INDEX DEMONSTRATION ON match_events
-- ============================================================================
-- Accelerated via idx_events_gin USING GIN(events) with containment operator @>

EXPLAIN (ANALYZE, BUFFERS)
SELECT match_id, count(*)
FROM match_events
WHERE events @> '[{"event_type": "kill"}]'
GROUP BY match_id;


-- ============================================================================
-- 3. PARTIAL INDEX DEMONSTRATION
-- ============================================================================
-- Uses idx_perf_rating_outliers ON fact_player_performance(rating) WHERE rating > 2.0

EXPLAIN (ANALYZE, BUFFERS)
SELECT player_key, match_id, rating
FROM fact_player_performance
WHERE rating > 2.0;


-- ============================================================================
-- 4. COVERING INDEX DEMONSTRATION (Index-Only Scan)
-- ============================================================================
-- Uses idx_perf_game_cover ON fact_player_performance(game_key) INCLUDE (rating, kills)

EXPLAIN (ANALYZE, BUFFERS)
SELECT game_key, ROUND(AVG(rating), 2) AS avg_rating, SUM(kills) AS total_kills
FROM fact_player_performance
WHERE game_key = 1
GROUP BY game_key;


-- ============================================================================
-- 5. BITMAP INDEX SCAN DEMONSTRATION (Diagnostic / Planner Inspection)
-- ============================================================================
-- Combines selective player and team predicates where planner utilizes BitmapAnd

EXPLAIN (ANALYZE, BUFFERS)
SELECT match_id, player_key, rating
FROM fact_player_performance
WHERE player_key = 1 AND team_key = 1;
