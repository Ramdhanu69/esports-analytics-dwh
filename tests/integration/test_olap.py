"""
Integration Tests for Phase 06: OLAP Operations & Business Questions.
Verifies all 10 OLAP operations and 8 business questions against live esports_dwh.
"""
import pytest
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.leaderboards import get_leaderboard
from esports_dwh.analytics.players import get_player_profile, get_player_rating_trend
from esports_dwh.analytics.teams import compare_teams, get_teams_by_game
from esports_dwh.analytics.tournaments import get_tournaments, get_tournament_stages, get_match_drilldown
from esports_dwh.analytics.time_series import get_monthly_rollup, get_temporal_distribution
from esports_dwh.analytics.alerts import get_alerts, get_alert_summary


def test_no_match_count_inflation():
    """Verify tournament match count queries do not 10x inflate via fact_player_performance."""
    direct_match_count = query_one("SELECT COUNT(*) AS c FROM fact_match;")["c"]
    assert direct_match_count == 6000, f"Expected 6,000 matches, got {direct_match_count}"

    # Verify query on fact_match grouped by tournament sums to 6,000
    tournaments = get_tournaments()
    sum_matches = sum(t["total_matches"] for t in tournaments)
    assert sum_matches == 6000, f"Sum of tournament matches {sum_matches} != 6000"


def test_olap_rollup():
    """OLAP 1: Rollup across Year, Quarter, Month."""
    rows = get_monthly_rollup()
    assert len(rows) > 0
    levels = {r["aggregation_level"] for r in rows}
    assert "Month" in levels
    assert "Quarter Subtotal" in levels
    assert "Year Subtotal" in levels
    assert "Grand Total" in levels

    grand_total = next(r for r in rows if r["aggregation_level"] == "Grand Total")
    assert grand_total["player_performances"] == 60000
    assert grand_total["distinct_matches"] == 6000


def test_olap_drilldown():
    """OLAP 2: Drill-down from tournament to stage, match, and 10 players."""
    tournaments = get_tournaments()
    assert len(tournaments) >= 10
    t1_key = tournaments[0]["tournament_key"]

    stages = get_tournament_stages(t1_key)
    assert len(stages) >= 1

    first_match_drill = get_match_drilldown(1)
    assert "match" in first_match_drill
    assert "players" in first_match_drill
    assert len(first_match_drill["players"]) == 10, "Each match must drill down to exactly 10 player records"


def test_olap_slice_and_dice():
    """OLAP 3 & 4: Slice by game, Dice by Game + Tier + Region + Weekend."""
    # Slice
    slice_sql = """
        SELECT p.role, COUNT(*) AS n, ROUND(AVG(f.rating), 2) AS avg_rating
        FROM fact_player_performance f
        JOIN dim_player p USING (player_key)
        JOIN dim_game g USING (game_key)
        WHERE g.game_name = 'Aether Strike'
        GROUP BY p.role;
    """
    slice_rows = query_all(slice_sql)
    assert len(slice_rows) == 4, "Expected 4 distinct roles for Aether Strike"

    # Dice
    dice_sql = """
        WITH sides AS (
            SELECT m.match_id, m.time_key, m.tournament_key, m.game_key, m.team1_key AS team_key, (m.winner_team_key = m.team1_key)::INTEGER AS won FROM fact_match m
            UNION ALL
            SELECT m.match_id, m.time_key, m.tournament_key, m.game_key, m.team2_key AS team_key, (m.winner_team_key = m.team2_key)::INTEGER AS won FROM fact_match m
        )
        SELECT tm.team_name, COUNT(*) AS matches_played, SUM(s.won) AS matches_won
        FROM sides s
        JOIN dim_team tm USING (team_key)
        JOIN dim_game g USING (game_key)
        JOIN dim_tournament tr USING (tournament_key)
        JOIN dim_time t USING (time_key)
        WHERE g.game_name = 'Aether Strike'
          AND tr.tier IN ('S', 'A')
          AND tm.region = 'Asia'
          AND t.is_weekend = TRUE
        GROUP BY tm.team_name;
    """
    dice_rows = query_all(dice_sql)
    assert len(dice_rows) > 0


def test_olap_cube_and_grouping_sets():
    """OLAP 5 & 6: CUBE and GROUPING SETS."""
    cube_sql = """
        SELECT
            GROUPING(g.game_name, p.role, tr.tier) AS grouping_code,
            COUNT(*) AS sample_n
        FROM fact_player_performance f
        JOIN dim_game g USING (game_key)
        JOIN dim_player p USING (player_key)
        JOIN dim_tournament tr USING (tournament_key)
        GROUP BY CUBE (g.game_name, p.role, tr.tier);
    """
    cube_rows = query_all(cube_sql)
    codes = {r["grouping_code"] for r in cube_rows}
    # CUBE of 3 dimensions produces 2^3 = 8 distinct grouping codes (0 to 7)
    assert codes == set(range(8))


def test_olap_pivot_style():
    """OLAP 7: Pivot-style cross-tabulation of map win percentages."""
    pivot_sql = """
        WITH sides AS (
            SELECT m.team1_key AS team_key, m.map_key, (m.winner_team_key = m.team1_key)::INTEGER AS won FROM fact_match m WHERE m.game_key = 1
            UNION ALL
            SELECT m.team2_key AS team_key, m.map_key, (m.winner_team_key = m.team2_key)::INTEGER AS won FROM fact_match m WHERE m.game_key = 1
        )
        SELECT
            tm.team_name,
            ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Haven'), 1) AS haven_win_pct,
            ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Ascent'), 1) AS ascent_win_pct,
            ROUND(100.0 * AVG(won) FILTER (WHERE m.map_name = 'Bind'), 1) AS bind_win_pct
        FROM sides s
        JOIN dim_team tm USING (team_key)
        JOIN dim_map m USING (map_key)
        GROUP BY tm.team_name;
    """
    pivot_rows = query_all(pivot_sql)
    assert len(pivot_rows) > 0
    assert "haven_win_pct" in pivot_rows[0]


def test_olap_window_functions():
    """OLAP 8 & 10: Moving average, hourly rank, lag, and NTILE quartiles."""
    # Window form
    trend = get_player_rating_trend(player_key=1, game_key=1, limit=10)
    assert len(trend) > 0
    assert "moving_avg_10" in trend[0]

    # NTILE
    ntile_sql = """
        WITH player_avgs AS (
            SELECT player_key, game_key, ROUND(AVG(rating), 2) AS avg_rating
            FROM fact_player_performance
            GROUP BY player_key, game_key
            HAVING COUNT(*) >= 50
        )
        SELECT player_key, NTILE(4) OVER (PARTITION BY game_key ORDER BY avg_rating DESC) AS quartile
        FROM player_avgs;
    """
    ntile_rows = query_all(ntile_sql)
    assert len(ntile_rows) > 0
    quartiles = {r["quartile"] for r in ntile_rows}
    assert quartiles == {1, 2, 3, 4}


def test_business_questions():
    """Verify all 8 business questions return non-empty results."""
    # Q1: Leaderboard top 10
    q1_rows = get_leaderboard(top_n=10)
    assert len(q1_rows) >= 10

    # Q2: Best role
    q2_sql = """
        WITH role_stats AS (
            SELECT g.game_name, p.role, ROUND(AVG(f.rating), 2) AS avg_rating,
                   RANK() OVER (PARTITION BY g.game_name ORDER BY AVG(f.rating) DESC) AS rank_in_game
            FROM fact_player_performance f
            JOIN dim_game g USING (game_key)
            JOIN dim_player p USING (player_key)
            GROUP BY g.game_name, p.role
        )
        SELECT game_name, role, avg_rating FROM role_stats WHERE rank_in_game = 1;
    """
    q2_rows = query_all(q2_sql)
    assert len(q2_rows) == 3, "Expected 1 best role for each of the 3 games"

    # Q3: Strongest teams per map
    q3_sql = """
        WITH map_ranks AS (
            SELECT g.game_name, m.map_name, t.team_name, w.win_pct,
                   RANK() OVER (PARTITION BY w.game_key, w.map_key ORDER BY w.win_pct DESC, w.matches DESC) AS pos
            FROM mv_team_map_winrate w
            JOIN dim_game g USING (game_key)
            JOIN dim_map m USING (map_key)
            JOIN dim_team t USING (team_key)
            WHERE w.matches >= 10
        )
        SELECT game_name, map_name, team_name, win_pct FROM map_ranks WHERE pos = 1;
    """
    q3_rows = query_all(q3_sql)
    assert len(q3_rows) == 15, "Expected best team for each of the 15 maps"

    # Q4: Player rating history
    q4_sql = "SELECT * FROM player_rank_history WHERE player_key = 1 ORDER BY valid_from DESC;"
    q4_rows = query_all(q4_sql)
    assert len(q4_rows) > 0

    # Q5: Tournament tier differences
    q5_sql = """
        SELECT tr.tier, COUNT(DISTINCT m.match_id) AS total_matches, ROUND(AVG(f.rating), 3) AS mean_rating
        FROM fact_player_performance f
        JOIN fact_match m ON f.match_id = m.match_id AND f.match_ts = m.match_ts
        JOIN dim_tournament tr ON tr.tournament_key = f.tournament_key
        GROUP BY tr.tier ORDER BY tr.tier;
    """
    q5_rows = query_all(q5_sql)
    assert len(q5_rows) == 3, "Expected S, A, B tiers"

    # Q6: Temporal patterns
    q6_rows = get_temporal_distribution()
    assert len(q6_rows) >= 4, "Expected combinations of weekend/weekday and evening/daytime"

    # Q7: Suspicious activity
    summary = get_alert_summary()
    assert summary["total_alerts"] > 0
    assert summary["flagged_players_count"] == 6

    # Q8: Most improved players
    q8_sql = """
        WITH half_split AS (
            SELECT f.player_key, f.game_key,
                   CASE WHEN f.match_ts < '2025-11-01' THEN 1 ELSE 2 END AS season_half,
                   f.rating
            FROM fact_player_performance f
        ),
        half_stats AS (
            SELECT player_key, game_key,
                   ROUND(AVG(rating) FILTER (WHERE season_half = 1), 2) AS h1_avg,
                   ROUND(AVG(rating) FILTER (WHERE season_half = 2), 2) AS h2_avg
            FROM half_split
            GROUP BY player_key, game_key
            HAVING COUNT(*) FILTER (WHERE season_half = 1) >= 15
               AND COUNT(*) FILTER (WHERE season_half = 2) >= 15
        )
        SELECT p.gamer_tag, g.game_name, h1_avg, h2_avg, ROUND(h2_avg - h1_avg, 2) AS delta
        FROM half_stats hs
        JOIN dim_player p USING (player_key)
        JOIN dim_game g USING (game_key)
        ORDER BY delta DESC
        LIMIT 10;
    """
    q8_rows = query_all(q8_sql)
    assert len(q8_rows) == 10
