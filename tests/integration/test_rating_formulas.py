"""
Rating and rank-change formulas, checked against the SQL that owns them (esports_dwh_test).
Rank tier boundaries are covered in test_active_temporal.py.
Every test rolls back, so it leaves no rows behind.
"""
import pytest
from esports_dwh.db import get_db_connection


@pytest.fixture
def cur():
    conn = get_db_connection(use_test_db=True)
    try:
        yield conn.cursor()
    finally:
        conn.rollback()
        conn.close()


@pytest.mark.parametrize("deaths, expected", [(0, 2.20), (1, 2.20), (2, 2.20), (3, 1.73)])
def test_deaths_per_round_is_floored_at_point_one(cur, deaths, expected):
    # 14 kills, 5 assists and 1500 damage over 20 rounds score 0.80 before the survival term,
    # 0.20 * (0.70 / dpr). With dpr floored at 0.1 that term is 1.40 for 0, 1 or 2 deaths.
    cur.execute("SELECT fn_player_rating(14, %s, 5, 1500, 20) AS rating", (deaths,))
    assert float(cur.fetchone()["rating"]) == expected


@pytest.mark.parametrize(
    "result, expected_win_prob, delta, points, tier",
    [
        ("W", 0.50, 13, 1403, "Gold"),  # 12.5 rounds away from zero and crosses Silver -> Gold
        ("L", 0.50, -13, 1377, "Silver"),
        ("W", 0.20, 20, 1410, "Gold"),  # an upset win pays more
        ("W", 0.90, 3, 1393, "Silver"),  # a favourite gains little
        ("L", 0.90, -23, 1367, "Silver"),
    ],
)
def test_rank_change_is_25_times_actual_minus_expected(cur, result, expected_win_prob, delta, points, tier):
    cur.execute(
        """
        INSERT INTO dim_time (time_key, full_date, hour, day_name, week, month, month_name, quarter, year, is_weekend, season)
        VALUES (2025060112, '2025-06-01', 12, 'Sunday', 22, 6, 'June', 2, 2025, TRUE, 'Summer') ON CONFLICT DO NOTHING;
        INSERT INTO dim_game (game_key, game_name, genre, publisher)
        VALUES (998, 'Formula Arena', 'Shooter', 'Test Publisher') ON CONFLICT DO NOTHING;
        INSERT INTO dim_map (map_key, map_name, game_key, map_type)
        VALUES (998, 'Formula Map', 998, 'Standard') ON CONFLICT DO NOTHING;
        INSERT INTO dim_team (team_key, team_name, country, region, founded_year)
        VALUES (981, 'Formula Team', 'USA', 'North America', 2024) ON CONFLICT DO NOTHING;
        INSERT INTO dim_tournament (tournament_key, tournament_name, tier, prize_pool_inr, region, start_date, end_date)
        VALUES (998, 'Formula Cup', 'B', 0, 'Europe', '2025-05-01', '2025-07-01') ON CONFLICT DO NOTHING;
        INSERT INTO dim_player (player_key, gamer_tag, real_name, country, age, role, join_date, initial_rank_points)
        VALUES (9981, 'Formula_Player', 'Test User', 'USA', 22, 'Sniper', '2024-01-01', 1390) ON CONFLICT DO NOTHING;
        """
    )
    cur.execute(
        """
        INSERT INTO fact_player_performance (
            match_id, match_ts, time_key, player_key, team_key, game_key, map_key, tournament_key,
            kills, deaths, assists, headshots, damage, score, rounds_played,
            rating, expected_win_prob, rank_points_delta, result
        )
        VALUES (998001, '2025-06-01 12:00:00', 2025060112, 9981, 981, 998, 998, 998,
                8, 10, 3, 2, 850, 1200, 20, 0, %s, 0, %s)
        RETURNING rank_points_delta
        """,
        (expected_win_prob, result),
    )
    assert cur.fetchone()["rank_points_delta"] == delta

    cur.execute("SELECT rating_points, rank_tier FROM player_rank_current WHERE player_key = 9981 AND game_key = 998")
    assert cur.fetchone() == {"rating_points": points, "rank_tier": tier}
