-- 07_olap_queries.sql
-- Complete Executable Suite of OLAP Operations and 8 Business-Answer Queries
-- Run against populated esports_dwh database.

-- ============================================================================
-- PART 1: TEN REQUIRED OLAP OPERATIONS
-- ============================================================================

-- 1. ROLLUP: Year -> Quarter -> Month hierarchy with grouping labels
SELECT
    t.year,
    t.quarter,
    t.month,
    GROUPING(t.year, t.quarter, t.month) AS grouping_code,
    CASE
        WHEN GROUPING(t.year, t.quarter, t.month) = 0 THEN 'Month'
        WHEN GROUPING(t.year, t.quarter, t.month) = 1 THEN 'Quarter Subtotal'
        WHEN GROUPING(t.year, t.quarter, t.month) = 3 THEN 'Year Subtotal'
        ELSE 'Grand Total'
    END AS aggregation_level,
    COUNT(*) AS player_performances,
    ROUND(AVG(f.rating), 2) AS avg_rating
FROM fact_player_performance f
JOIN dim_time t USING (time_key)
GROUP BY ROLLUP (t.year, t.quarter, t.month)
ORDER BY t.year NULLS LAST, t.quarter NULLS LAST, t.month NULLS LAST;

-- 2. DRILL-DOWN: Tournament -> Stage -> Match -> 10 Player Records
SELECT
    tr.tournament_name,
    m.stage,
    m.match_id,
    m.match_ts,
    m.team1_score,
    m.team2_score,
    p.gamer_tag,
    f.kills,
    f.deaths,
    f.rating,
    f.is_mvp
FROM fact_match m
JOIN dim_tournament tr USING (tournament_key)
JOIN fact_player_performance f ON f.match_id = m.match_id AND f.match_ts = m.match_ts
JOIN dim_player p ON p.player_key = f.player_key
WHERE tr.tournament_key = 1
ORDER BY m.stage, m.match_id, f.rating DESC
LIMIT 50;

-- 3. SLICE: One game (Aether Strike), group by role, show avg rating and sample n
SELECT
    p.role,
    COUNT(*) AS total_appearances,
    ROUND(AVG(f.rating), 2) AS avg_rating,
    ROUND(AVG(f.kills), 2) AS avg_kills,
    ROUND(100.0 * SUM(f.headshots) / NULLIF(SUM(f.kills), 0), 2) AS hs_pct
FROM fact_player_performance f
JOIN dim_player p USING (player_key)
JOIN dim_game g USING (game_key)
WHERE g.game_name = 'Aether Strike'
GROUP BY p.role
ORDER BY avg_rating DESC;

-- 4. DICE: Game + Tier S/A + Region Asia + Weekend
WITH sides AS (
    SELECT m.match_id, m.match_ts, m.time_key, m.tournament_key, m.game_key, m.team1_key AS team_key, (m.winner_team_key = m.team1_key)::INTEGER AS won FROM fact_match m
    UNION ALL
    SELECT m.match_id, m.match_ts, m.time_key, m.tournament_key, m.game_key, m.team2_key AS team_key, (m.winner_team_key = m.team2_key)::INTEGER AS won FROM fact_match m
)
SELECT
    tm.team_name,
    COUNT(*) AS matches_played,
    SUM(s.won) AS matches_won,
    ROUND(100.0 * AVG(s.won), 2) AS win_pct
FROM sides s
JOIN dim_team tm USING (team_key)
JOIN dim_game g USING (game_key)
JOIN dim_tournament tr USING (tournament_key)
JOIN dim_time t USING (time_key)
WHERE g.game_name = 'Aether Strike'
  AND tr.tier IN ('S', 'A')
  AND tm.region = 'Asia'
  AND t.is_weekend = TRUE
GROUP BY tm.team_name
HAVING COUNT(*) >= 5
ORDER BY win_pct DESC;

-- 5. CUBE: CUBE(game_name, role, tier) with 2^3 grouping sets
SELECT
    COALESCE(g.game_name, 'ALL GAMES') AS game_name,
    COALESCE(p.role, 'ALL ROLES') AS role,
    COALESCE(tr.tier::TEXT, 'ALL TIERS') AS tier,
    GROUPING(g.game_name, p.role, tr.tier) AS grouping_code,
    COUNT(*) AS sample_n,
    ROUND(AVG(f.rating), 2) AS avg_rating
FROM fact_player_performance f
JOIN dim_game g USING (game_key)
JOIN dim_player p USING (player_key)
JOIN dim_tournament tr USING (tournament_key)
GROUP BY CUBE (g.game_name, p.role, tr.tier)
ORDER BY grouping_code, game_name, role;

-- 6. GROUPING SETS: Explicit comparison
SELECT
    t.year,
    g.game_name,
    COUNT(*) AS appearances,
    ROUND(AVG(f.rating), 2) AS avg_rating
FROM fact_player_performance f
JOIN dim_time t USING (time_key)
JOIN dim_game g USING (game_key)
GROUP BY GROUPING SETS ((t.year, g.game_name), (g.game_name), (t.year), ())
ORDER BY t.year NULLS LAST, g.game_name NULLS LAST;

-- 7. PIVOT-Style: Team win percentages across 5 maps of Aether Strike
WITH sides AS (
    SELECT m.team1_key AS team_key, m.map_key, (m.winner_team_key = m.team1_key)::INTEGER AS won FROM fact_match m WHERE m.game_key = 1
    UNION ALL
    SELECT m.team2_key AS team_key, m.map_key, (m.winner_team_key = m.team2_key)::INTEGER AS won FROM fact_match m WHERE m.game_key = 1
)
SELECT
    tm.team_name,
    ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Haven'), 1) AS haven_win_pct,
    ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Ascent'), 1) AS ascent_win_pct,
    ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Bind'), 1) AS bind_win_pct,
    ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Split'), 1) AS split_win_pct,
    ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Lotus'), 1) AS lotus_win_pct
FROM sides s
JOIN dim_team tm USING (team_key)
JOIN dim_map m USING (map_key)
GROUP BY tm.team_name
ORDER BY tm.team_name
LIMIT 12;

-- 8. WINDOW Functions: Moving 10-match average rating, rank, lag
SELECT
    player_key,
    game_key,
    match_id,
    match_ts,
    rating,
    ROUND(AVG(rating) OVER (
        PARTITION BY player_key, game_key
        ORDER BY match_ts, match_id
        ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
    ), 2) AS moving_avg_10,
    RANK() OVER (
        PARTITION BY game_key, time_key
        ORDER BY rating DESC
    ) AS hourly_rank,
    LAG(rating, 1) OVER (
        PARTITION BY player_key, game_key
        ORDER BY match_ts, match_id
    ) AS prev_rating
FROM fact_player_performance
WHERE player_key = 1 AND game_key = 1
ORDER BY match_ts, match_id
LIMIT 20;

-- 9. TEMPORAL AS-OF: Query rank tier and points at exact past timestamp
SELECT * FROM fn_player_rank_as_of(1, 1, TIMESTAMP '2025-06-15 12:00:00');

-- 10. NTILE: Quartile breakdown of players by average rating
WITH player_avgs AS (
    SELECT
        player_key,
        game_key,
        COUNT(*) AS matches,
        ROUND(AVG(rating), 2) AS avg_rating
    FROM fact_player_performance
    GROUP BY player_key, game_key
    HAVING COUNT(*) >= 50
)
SELECT
    p.gamer_tag,
    g.game_name,
    pa.matches,
    pa.avg_rating,
    NTILE(4) OVER (PARTITION BY pa.game_key ORDER BY pa.avg_rating DESC) AS skill_quartile
FROM player_avgs pa
JOIN dim_player p USING (player_key)
JOIN dim_game g USING (game_key)
ORDER BY pa.game_key, skill_quartile, pa.avg_rating DESC
LIMIT 50;


-- ============================================================================
-- PART 2: EIGHT BUSINESS QUESTIONS
-- ============================================================================

-- Q1: Top 10 players per game (min 50 matches)
SELECT
    game_key,
    gamer_tag,
    role,
    country,
    matches,
    avg_rating,
    kpr,
    hs_pct,
    win_pct,
    rnk
FROM mv_leaderboard
WHERE rnk <= 10
ORDER BY game_key, rnk;

-- Q2: Best-performing role in each game
WITH role_stats AS (
    SELECT
        g.game_name,
        p.role,
        COUNT(*) AS sample_size,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        ROUND(AVG(f.kills), 2) AS avg_kills,
        RANK() OVER (PARTITION BY g.game_name ORDER BY AVG(f.rating) DESC) AS rank_in_game
    FROM fact_player_performance f
    JOIN dim_game g USING (game_key)
    JOIN dim_player p USING (player_key)
    GROUP BY g.game_name, p.role
)
SELECT game_name, role, sample_size, avg_rating, avg_kills
FROM role_stats
WHERE rank_in_game = 1
ORDER BY game_name;

-- Q3: Strongest teams on each map (unfolded fact_match grain)
WITH map_ranks AS (
    SELECT
        g.game_name,
        m.map_name,
        t.team_name,
        w.matches,
        w.wins,
        w.win_pct,
        RANK() OVER (PARTITION BY w.game_key, w.map_key ORDER BY w.win_pct DESC, w.matches DESC) AS pos
    FROM mv_team_map_winrate w
    JOIN dim_game g USING (game_key)
    JOIN dim_map m USING (map_key)
    JOIN dim_team t USING (team_key)
    WHERE w.matches >= 10
)
SELECT game_name, map_name, team_name, matches, wins, win_pct
FROM map_ranks
WHERE pos = 1
ORDER BY game_name, map_name;

-- Q4: Player rating form and historical rank/points timeline
SELECT
    p.gamer_tag,
    h.game_key,
    h.rank_tier,
    h.rating_points,
    h.valid_from,
    h.valid_to
FROM player_rank_history h
JOIN dim_player p USING (player_key)
WHERE h.player_key = 1 AND h.game_key = 1
ORDER BY h.valid_from DESC
LIMIT 15;

-- Q5: Difference in mean rating between S/A/B tier tournaments
SELECT
    tr.tier,
    COUNT(DISTINCT tr.tournament_key) AS tournament_count,
    COUNT(DISTINCT m.match_id) AS total_matches,
    COUNT(*) AS total_performances,
    ROUND(AVG(f.rating), 3) AS mean_rating,
    ROUND(AVG(f.kills), 2) AS mean_kills,
    ROUND(100.0 * SUM(f.headshots) / NULLIF(SUM(f.kills), 0), 2) AS hs_pct
FROM fact_player_performance f
JOIN fact_match m ON f.match_id = m.match_id AND f.match_ts = m.match_ts
JOIN dim_tournament tr ON tr.tournament_key = f.tournament_key
GROUP BY tr.tier
ORDER BY tr.tier;

-- Q6: Weekend vs Weekday and Evening vs Daytime activity & rating
SELECT
    t.is_weekend,
    CASE WHEN t.hour BETWEEN 17 AND 23 THEN 'Evening (17-23)' ELSE 'Day/Morning (0-16)' END AS time_of_day,
    COUNT(DISTINCT m.match_id) AS total_matches,
    COUNT(*) AS total_performances,
    ROUND(AVG(f.rating), 2) AS avg_rating
FROM fact_player_performance f
JOIN fact_match m ON f.match_id = m.match_id AND f.match_ts = m.match_ts
JOIN dim_time t ON t.time_key = f.time_key
GROUP BY t.is_weekend, CASE WHEN t.hour BETWEEN 17 AND 23 THEN 'Evening (17-23)' ELSE 'Day/Morning (0-16)' END
ORDER BY t.is_weekend, time_of_day;

-- Q7: Suspicious player signals (counts, reasons, review status)
SELECT
    p.gamer_tag,
    g.game_name,
    COUNT(*) AS total_alerts,
    COUNT(*) FILTER (WHERE NOT a.reviewed) AS open_alerts,
    COUNT(*) FILTER (WHERE a.reviewed) AS reviewed_alerts,
    MAX(a.match_ts) AS latest_alert_ts,
    p.is_flagged
FROM suspicious_activity_log a
JOIN dim_player p USING (player_key)
JOIN dim_game g USING (game_key)
GROUP BY p.player_key, p.gamer_tag, g.game_name, p.is_flagged
ORDER BY total_alerts DESC;

-- Q8: Most improved player across first vs second half of season
WITH half_split AS (
    SELECT
        f.player_key,
        f.game_key,
        CASE WHEN f.match_ts < '2025-11-01' THEN 1 ELSE 2 END AS season_half,
        f.rating
    FROM fact_player_performance f
),
half_stats AS (
    SELECT
        player_key,
        game_key,
        ROUND(AVG(rating) FILTER (WHERE season_half = 1), 2) AS h1_avg_rating,
        COUNT(*) FILTER (WHERE season_half = 1) AS h1_matches,
        ROUND(AVG(rating) FILTER (WHERE season_half = 2), 2) AS h2_avg_rating,
        COUNT(*) FILTER (WHERE season_half = 2) AS h2_matches
    FROM half_split
    GROUP BY player_key, game_key
    HAVING COUNT(*) FILTER (WHERE season_half = 1) >= 15
       AND COUNT(*) FILTER (WHERE season_half = 2) >= 15
)
SELECT
    p.gamer_tag,
    g.game_name,
    h1_matches,
    h1_avg_rating,
    h2_matches,
    h2_avg_rating,
    ROUND(h2_avg_rating - h1_avg_rating, 2) AS rating_delta
FROM half_stats hs
JOIN dim_player p USING (player_key)
JOIN dim_game g USING (game_key)
ORDER BY rating_delta DESC
LIMIT 10;
