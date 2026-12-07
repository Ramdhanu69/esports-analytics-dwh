-- 06_materialized_views.sql
-- Four Materialized Views with Unique Indexes for Concurrent Refresh

BEGIN;

-- 1. mv_leaderboard: Minimum 50 matches, ranked within game
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_leaderboard AS
WITH player_stats AS (
    SELECT
        f.game_key,
        f.player_key,
        p.gamer_tag,
        p.role,
        p.country,
        COUNT(*) AS matches,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        ROUND(AVG(f.kills), 2) AS avg_kills,
        ROUND(SUM(f.kills)::NUMERIC / NULLIF(SUM(f.rounds_played), 0), 3) AS kpr,
        ROUND(100.0 * SUM(f.headshots) / NULLIF(SUM(f.kills), 0), 2) AS hs_pct,
        ROUND(100.0 * AVG((f.result = 'W')::INTEGER), 2) AS win_pct
    FROM fact_player_performance f
    JOIN dim_player p USING (player_key)
    GROUP BY f.game_key, f.player_key, p.gamer_tag, p.role, p.country
    HAVING COUNT(*) >= 50
)
SELECT *,
       RANK() OVER (PARTITION BY game_key ORDER BY avg_rating DESC) AS rnk
FROM player_stats
WITH NO DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_mv_leaderboard ON mv_leaderboard(game_key, player_key);

-- 2. mv_team_map_winrate: Correct match grain from unfolded fact_match
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_team_map_winrate AS
WITH sides AS (
    SELECT match_id, game_key, map_key, team1_key AS team_key, (winner_team_key = team1_key)::INTEGER AS won
    FROM fact_match
    UNION ALL
    SELECT match_id, game_key, map_key, team2_key AS team_key, (winner_team_key = team2_key)::INTEGER AS won
    FROM fact_match
)
SELECT
    team_key,
    game_key,
    map_key,
    COUNT(*) AS matches,
    SUM(won) AS wins,
    ROUND(100.0 * AVG(won), 2) AS win_pct
FROM sides
GROUP BY team_key, game_key, map_key
WITH NO DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_mv_team_map ON mv_team_map_winrate(team_key, game_key, map_key);

-- 3. mv_monthly_player_stats: (player_key, game_key, year, month)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_monthly_player_stats AS
SELECT
    f.player_key,
    f.game_key,
    t.year,
    t.month,
    COUNT(*) AS matches,
    ROUND(AVG(f.rating), 2) AS avg_rating,
    SUM(f.kills) AS kills,
    ROUND(100.0 * AVG((f.result = 'W')::INTEGER), 2) AS win_pct,
    ROUND(SUM(f.damage)::NUMERIC / NULLIF(SUM(f.rounds_played), 0), 2) AS adr
FROM fact_player_performance f
JOIN dim_time t USING (time_key)
GROUP BY f.player_key, f.game_key, t.year, t.month
WITH NO DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_mv_monthly ON mv_monthly_player_stats(player_key, game_key, year, month);

-- 4. mv_tournament_summary: Matches from fact_match to avoid 10x duplication
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_tournament_summary AS
WITH match_counts AS (
    SELECT tournament_key, game_key, COUNT(*) AS matches
    FROM fact_match
    GROUP BY tournament_key, game_key
),
player_ratings AS (
    SELECT tournament_key, game_key, ROUND(AVG(rating), 2) AS avg_rating
    FROM fact_player_performance
    GROUP BY tournament_key, game_key
),
ranked_players AS (
    SELECT
        tournament_key,
        game_key,
        player_key,
        AVG(rating) AS avg_player_rating,
        ROW_NUMBER() OVER (PARTITION BY tournament_key, game_key ORDER BY AVG(rating) DESC, player_key) AS pos
    FROM fact_player_performance
    GROUP BY tournament_key, game_key, player_key
)
SELECT
    m.tournament_key,
    m.game_key,
    m.matches,
    p.avg_rating,
    r.player_key AS top_player_key
FROM match_counts m
JOIN player_ratings p ON (p.tournament_key = m.tournament_key AND p.game_key = m.game_key)
LEFT JOIN ranked_players r ON (r.tournament_key = m.tournament_key AND r.game_key = m.game_key AND r.pos = 1)
WITH NO DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_mv_tournament ON mv_tournament_summary(tournament_key, game_key);

COMMIT;

-- Stored procedure to refresh all views safely
CREATE OR REPLACE PROCEDURE sp_refresh_all_views()
LANGUAGE plpgsql AS $$
BEGIN
    REFRESH MATERIALIZED VIEW mv_leaderboard;
    REFRESH MATERIALIZED VIEW mv_team_map_winrate;
    REFRESH MATERIALIZED VIEW mv_monthly_player_stats;
    REFRESH MATERIALIZED VIEW mv_tournament_summary;
END;
$$;
