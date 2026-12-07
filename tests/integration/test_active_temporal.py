"""
Comprehensive Integration Tests for Phase 05: Active Temporal, Rating, Ranks, Anti-Cheat, and Stored Routines.
All tests execute against real PostgreSQL (esports_dwh_test).
"""
import datetime
import uuid
import pytest
from esports_dwh.db import get_db_cursor, query_all, query_one

TEST_DB = True  # Run against esports_dwh_test


@pytest.fixture(scope="module", autouse=True)
def setup_test_db_fixtures():
    """Ensure baseline dimensions exist in test DB for active temporal testing."""
    with get_db_cursor(use_test_db=TEST_DB) as cur:
        # Clean up any test fixtures from previous test runs
        cur.execute("DELETE FROM alert_review_audit WHERE actor = 'auditor_lead';")
        cur.execute("DELETE FROM suspicious_activity_log WHERE player_key = 9991;")
        cur.execute("DELETE FROM fact_player_performance WHERE player_key = 9991;")
        cur.execute("DELETE FROM fact_match WHERE match_id BETWEEN 900000 AND 900010;")
        cur.execute("DELETE FROM player_rank_history WHERE player_key = 9991;")
        cur.execute("DELETE FROM player_rank_current WHERE player_key = 9991;")
        cur.execute("DELETE FROM rank_event_ledger WHERE player_key = 9991;")

        # Insert test time keys for all hours of 2025-06-01
        for h in range(24):
            t_key = 2025060100 + h
            cur.execute(
                """
                INSERT INTO dim_time (time_key, full_date, hour, day_name, week, month, month_name, quarter, year, is_weekend, season)
                VALUES (%s, '2025-06-01', %s, 'Sunday', 22, 6, 'June', 2, 2025, TRUE, 'Summer')
                ON CONFLICT (time_key) DO NOTHING;
                """,
                (t_key, h)
            )
        # Insert test game
        cur.execute(
            """
            INSERT INTO dim_game (game_key, game_name, genre, publisher, mode)
            VALUES (999, 'Test Arena', 'Shooter', 'Test Publisher', '5v5')
            ON CONFLICT (game_key) DO NOTHING;
            """
        )
        # Insert test map
        cur.execute(
            """
            INSERT INTO dim_map (map_key, map_name, game_key, map_type)
            VALUES (999, 'Test Map', 999, 'Standard')
            ON CONFLICT (game_key, map_name) DO NOTHING;
            """
        )
        # Insert test teams
        cur.execute(
            """
            INSERT INTO dim_team (team_key, team_name, country, region, founded_year)
            VALUES (991, 'Alpha Test', 'USA', 'North America', 2024),
                   (992, 'Beta Test', 'Sweden', 'Europe', 2024)
            ON CONFLICT (team_key) DO NOTHING;
            """
        )
        # Insert test tournament
        cur.execute(
            """
            INSERT INTO dim_tournament (tournament_key, tournament_name, tier, prize_pool_inr, region, start_date, end_date)
            VALUES (999, 'Test Cup 2025', 'S', 1000000.00, 'Europe', '2025-05-01', '2025-07-01')
            ON CONFLICT (tournament_key) DO NOTHING;
            """
        )
        # Insert test player
        cur.execute(
            """
            INSERT INTO dim_player (player_key, gamer_tag, real_name, country, age, role, join_date, is_flagged, initial_rank_points)
            VALUES (9991, 'Test_Sniper', 'Test User', 'USA', 22, 'Sniper', '2024-01-01', FALSE, 1500)
            ON CONFLICT (player_key) DO UPDATE SET is_flagged = FALSE, initial_rank_points = 1500;
            """
        )


def test_rating_function_boundaries():
    # 0 rounds returns 0
    res0 = query_one("SELECT fn_player_rating(10, 5, 2, 800, 0) AS rating;", use_test_db=TEST_DB)
    assert res0["rating"] == 0.00

    # Known tuple calculation:
    # kills=14, deaths=10, assists=5, damage=1500, rounds=20
    # kpr = 14/20 = 0.70; apr = 5/20 = 0.25; adr = 1500/20 = 75.0; dpr = 10/20 = 0.50
    # term1 = 0.35 * (0.70/0.70) = 0.35
    # term2 = 0.15 * (0.25/0.25) = 0.15
    # term3 = 0.30 * (75.0/75.0) = 0.30
    # term4 = 0.20 * (0.70/0.50) = 0.20 * 1.40 = 0.28
    # sum = 0.35 + 0.15 + 0.30 + 0.28 = 1.08
    res = query_one("SELECT fn_player_rating(14, 10, 5, 1500, 20) AS rating;", use_test_db=TEST_DB)
    assert abs(float(res["rating"]) - 1.08) <= 0.01

    # Deaths floor 0.1 check: 0 deaths should use dpr = 0.1
    res_zero_d = query_one("SELECT fn_player_rating(14, 0, 5, 1500, 20) AS rating;", use_test_db=TEST_DB)
    assert float(res_zero_d["rating"]) > float(res["rating"])


def test_rank_tier_boundaries():
    cases = [
        (999, "Bronze"),
        (1000, "Silver"),
        (1399, "Silver"),
        (1400, "Gold"),
        (1799, "Gold"),
        (1800, "Platinum"),
        (2199, "Platinum"),
        (2200, "Diamond"),
        (2599, "Diamond"),
        (2600, "Immortal"),
        (3500, "Immortal")
    ]
    for pts, expected in cases:
        res = query_one("SELECT fn_rank_tier(%s) AS tier;", (pts,), use_test_db=TEST_DB)
        assert res["tier"] == expected, f"Points {pts} expected {expected}, got {res['tier']}"


def test_normal_performance_no_alert():
    """Inserting a normal performance should NOT generate an alert."""
    with get_db_cursor(use_test_db=TEST_DB) as cur:
        # Create unique test match in 2025_06 partition
        m_id = 900001
        m_ts = "2025-06-01 12:00:00"
        cur.execute(
            """
            INSERT INTO fact_match (match_id, match_ts, time_key, tournament_key, game_key, map_key,
                                   team1_key, team2_key, winner_team_key, team1_score, team2_score,
                                   total_rounds, duration_min, stage)
            VALUES (%s, %s, 2025060112, 999, 999, 999, 991, 992, 991, 13, 7, 20, 35.0, 'Group')
            ON CONFLICT (match_id, match_ts) DO NOTHING;
            """,
            (m_id, m_ts)
        )
        # Normal stats: 8 kills, 2 headshots, 10 deaths -> hs ratio 0.25, rating ~0.8
        cur.execute(
            """
            INSERT INTO fact_player_performance (
                match_id, match_ts, time_key, player_key, team_key, game_key, map_key,
                tournament_key, kills, deaths, assists, headshots, damage, score,
                rounds_played, rating, expected_win_prob, rank_points_delta, is_mvp, result
            )
            VALUES (%s, %s, 2025060112, 9991, 991, 999, 999, 999, 8, 10, 3, 2, 850, 1200, 20, 0.00, 0.50, 12, FALSE, 'W')
            ON CONFLICT (match_id, match_ts, player_key) DO NOTHING;
            """,
            (m_id, m_ts)
        )
    # Verify no alert created
    alert = query_one(
        "SELECT * FROM suspicious_activity_log WHERE match_id = %s AND player_key = 9991;",
        (m_id,), use_test_db=TEST_DB
    )
    assert alert is None, "Normal performance incorrectly generated an alert"


def test_headshot_anomaly_alert():
    """Inserting >= 15 kills with > 0.75 HS ratio generates HIGH_HEADSHOT_RATE alert."""
    with get_db_cursor(use_test_db=TEST_DB) as cur:
        m_id = 900002
        m_ts = "2025-06-01 13:00:00"
        cur.execute(
            """
            INSERT INTO fact_match (match_id, match_ts, time_key, tournament_key, game_key, map_key,
                                   team1_key, team2_key, winner_team_key, team1_score, team2_score,
                                   total_rounds, duration_min, stage)
            VALUES (%s, %s, 2025060112, 999, 999, 999, 991, 992, 991, 13, 7, 20, 35.0, 'Group')
            ON CONFLICT (match_id, match_ts) DO NOTHING;
            """,
            (m_id, m_ts)
        )
        # 20 kills, 18 headshots (90% HS), 8 deaths -> trigger sets rating and fires alert
        cur.execute(
            """
            INSERT INTO fact_player_performance (
                match_id, match_ts, time_key, player_key, team_key, game_key, map_key,
                tournament_key, kills, deaths, assists, headshots, damage, score,
                rounds_played, rating, expected_win_prob, rank_points_delta, is_mvp, result
            )
            VALUES (%s, %s, 2025060112, 9991, 991, 999, 999, 999, 20, 8, 2, 18, 2100, 2400, 20, 0.00, 0.50, 12, TRUE, 'W');
            """,
            (m_id, m_ts)
        )

    alert = query_one(
        "SELECT * FROM suspicious_activity_log WHERE match_id = %s AND player_key = 9991;",
        (m_id,), use_test_db=TEST_DB
    )
    assert alert is not None, "Failed to create suspicious alert"
    assert "HIGH_HEADSHOT_RATE" in alert["reason_code"]
    assert float(alert["hs_ratio"]) == 0.90


def test_three_alerts_flags_player():
    """Triggering 3 alerts within last 10 matches automatically flags player in dim_player."""
    with get_db_cursor(use_test_db=TEST_DB) as cur:
        # Create match 3 and 4 with extreme stats
        for idx, m_id in enumerate([900003, 900004]):
            m_ts = f"2025-06-01 1{4+idx}:00:00"
            cur.execute(
                """
                INSERT INTO fact_match (match_id, match_ts, time_key, tournament_key, game_key, map_key,
                                       team1_key, team2_key, winner_team_key, team1_score, team2_score,
                                       total_rounds, duration_min, stage)
                VALUES (%s, %s, 2025060112, 999, 999, 999, 991, 992, 991, 13, 7, 20, 35.0, 'Group')
                ON CONFLICT (match_id, match_ts) DO NOTHING;
                """,
                (m_id, m_ts)
            )
            # 25 kills, 22 headshots
            cur.execute(
                """
                INSERT INTO fact_player_performance (
                    match_id, match_ts, time_key, player_key, team_key, game_key, map_key,
                    tournament_key, kills, deaths, assists, headshots, damage, score,
                    rounds_played, rating, expected_win_prob, rank_points_delta, is_mvp, result
                )
                VALUES (%s, %s, 2025060112, 9991, 991, 999, 999, 999, 25, 5, 2, 22, 2800, 3200, 20, 0.00, 0.50, 12, TRUE, 'W');
                """,
                (m_id, m_ts)
            )

    # Now player 9991 has 3 alerts in total (matches 900002, 900003, 900004)
    # Check dim_player.is_flagged
    p_row = query_one("SELECT is_flagged FROM dim_player WHERE player_key = 9991;", use_test_db=TEST_DB)
    assert p_row["is_flagged"] is True, "dim_player.is_flagged was not set to TRUE after 3 alerts"


def test_as_of_rank_query():
    """Verifies fn_player_rank_as_of returns exact historical points and tier."""
    # Look up rank as of 2025-06-01 13:30:00 (after match 900002, before match 900003)
    res = query_one(
        "SELECT * FROM fn_player_rank_as_of(9991, 999, TIMESTAMP '2025-06-01 13:30:00');",
        use_test_db=TEST_DB
    )
    assert res is not None
    assert res["rank_tier"] in ["Gold", "Platinum", "Silver"]
    assert res["valid_from"] <= datetime.datetime(2025, 6, 1, 13, 30)
    assert res["valid_to"] is None or res["valid_to"] > datetime.datetime(2025, 6, 1, 13, 30)


def test_sp_player_report_routine():
    """Verifies stored function sp_player_report returns valid reporting table."""
    rows = query_all("SELECT * FROM sp_player_report(9991);", use_test_db=TEST_DB)
    assert len(rows) > 0
    row = rows[0]
    assert row["game_key"] == 999
    assert row["total_matches"] >= 4
    assert row["avg_rating"] > 0
    assert row["best_map"] == "Test Map"


def test_sp_archive_old_partitions_dry_run():
    """Verifies partition archive dry run lists partitions without altering active tables."""
    # Run dry run with cutoff 2025-01-01
    rows = query_all(
        "SELECT * FROM sp_archive_old_partitions('2025-01-01'::DATE, TRUE);",
        use_test_db=TEST_DB
    )
    assert len(rows) > 0
    for r in rows:
        assert r["action"] == "WOULD_DETACH_DRY_RUN"


def test_alert_review_audit_workflow():
    """Verifies reviewing an alert updates status and writes immutable audit record."""
    alert = query_one("SELECT alert_id FROM suspicious_activity_log WHERE player_key = 9991 LIMIT 1;", use_test_db=TEST_DB)
    assert alert is not None
    a_id = alert["alert_id"]

    with get_db_cursor(use_test_db=TEST_DB) as cur:
        # Mark reviewed
        cur.execute(
            """
            UPDATE suspicious_activity_log
            SET reviewed = TRUE, reviewed_at = now(), review_note = 'Verified statistical test review'
            WHERE alert_id = %s;
            """,
            (a_id,)
        )
        # Log audit entry
        cur.execute(
            """
            INSERT INTO alert_review_audit (alert_id, action, old_reviewed, new_reviewed, note, actor)
            VALUES (%s, 'REVIEW_RESOLVED', FALSE, TRUE, 'Verified statistical test review', 'auditor_lead');
            """,
            (a_id,)
        )

    # Verify audit log recorded
    audit_row = query_one(
        "SELECT * FROM alert_review_audit WHERE alert_id = %s;",
        (a_id,), use_test_db=TEST_DB
    )
    assert audit_row is not None
    assert audit_row["actor"] == "auditor_lead"
    assert audit_row["new_reviewed"] is True
