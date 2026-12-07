"""
Integration Tests for Phase 09: Hardening, Security, Fault Recovery & Negative Cases.
Tests SQL injection resilience, connection error handling, ETL validation rejects, and transaction boundaries.
"""
import uuid
import pytest
import psycopg
from esports_dwh.db import query_all, query_one, get_db_connection
from esports_dwh.config import Settings
from esports_dwh.analytics.leaderboards import get_leaderboard
from esports_dwh.analytics.players import get_player_profile
from esports_dwh.analytics.teams import compare_teams
from esports_dwh.etl.validate import validate_staging


def test_sql_injection_resilience():
    """Verify analytics queries safely handle SQL injection payloads via parameter binding."""
    injection_strings = [
        "1; DROP TABLE dim_player; --",
        "' OR '1'='1",
        "1 UNION SELECT null, null, null, null, null, null, null, null, null, null, null --",
        "'; EXEC sp_review_alert(1, 'hacker', 'DISMISSED', 'pwned'); --"
    ]

    for payload in injection_strings:
        # Leaderboards role filter
        res = get_leaderboard(role=payload)
        assert isinstance(res, list)
        assert len(res) == 0, f"Payload '{payload}' should match 0 rows, got {len(res)}"

        # Teams comparison
        comp = compare_teams(1, 2, game_key=1)
        assert "head_to_head" in comp
        assert "map_comparison" in comp


def test_invalid_database_credentials_safe_error():
    """Verify connecting with bad credentials raises operational error without leaking password in exception string."""
    bad_settings = Settings(
        db_user="nonexistent_user_12345",
        db_password="super_secret_password_do_not_leak_xyz987"
    )
    with pytest.raises(psycopg.OperationalError) as exc_info:
        psycopg.connect(
            host=bad_settings.db_host,
            port=bad_settings.db_port,
            user=bad_settings.db_user,
            password=bad_settings.db_password,
            dbname="esports_dwh"
        )
    # Assert password is NOT exposed in error message
    assert "super_secret_password_do_not_leak_xyz987" not in str(exc_info.value)


def test_etl_rejects_negative_stats():
    """Verify validation engine catches negative kills, deaths, or impossible headshots."""
    batch_id = uuid.uuid4()
    match = {
        "match_id": 999999,
        "match_ts": "2025-06-01 12:00:00",
        "time_key": 2025060112,
        "tournament_key": 1,
        "game_key": 1,
        "map_key": 1,
        "team1_key": 1,
        "team2_key": 2,
        "winner_team_key": 1,
        "team1_score": 13,
        "team2_score": 7,
        "total_rounds": 20,
        "duration_min": 35.0,
        "stage": "Group"
    }
    bad_performances = [
        {
            "match_id": 999999,
            "match_ts": "2025-06-01 12:00:00",
            "time_key": 2025060112,
            "player_key": i,
            "team_key": 1 if i <= 5 else 2,
            "game_key": 1,
            "map_key": 1,
            "tournament_key": 1,
            "kills": -5 if i == 1 else 10,  # Negative kills on player 1!
            "deaths": 5,
            "assists": 2,
            "headshots": 0,
            "damage": 500,
            "score": 400,
            "rounds_played": 20,
            "rating": 0.50,
            "expected_win_prob": 0.50,
            "rank_points_delta": 0,
            "is_mvp": False,
            "result": "W" if i <= 5 else "L"
        }
        for i in range(1, 11)
    ]

    valid_m, valid_p, rejects = validate_staging(batch_id, [match], bad_performances)
    assert len(valid_m) == 0, "Match with invalid performance stats must be rejected"
    assert len(valid_p) == 0, "Performances of rejected match must not be loaded"
    assert rejects > 0, "Rejects count must be greater than 0"


def test_etl_rejects_invalid_match_scores():
    """Verify validation engine catches tied matches or zero rounds."""
    batch_id = uuid.uuid4()
    bad_matches = [
        {
            "match_id": 999991,
            "match_ts": "2025-06-01 12:00:00",
            "time_key": 2025060112,
            "tournament_key": 1,
            "game_key": 1,
            "map_key": 1,
            "team1_key": 1,
            "team2_key": 2,
            "winner_team_key": 1,
            "team1_score": 12,
            "team2_score": 12,  # Tie match in tactical shooter!
            "total_rounds": 24,
            "duration_min": 35.0,
            "stage": "Group"
        }
    ]
    perfs = [
        {
            "match_id": 999991,
            "match_ts": "2025-06-01 12:00:00",
            "time_key": 2025060112,
            "player_key": i,
            "team_key": 1 if i <= 5 else 2,
            "game_key": 1,
            "map_key": 1,
            "tournament_key": 1,
            "kills": 10,
            "deaths": 5,
            "assists": 2,
            "headshots": 3,
            "damage": 800,
            "score": 600,
            "rounds_played": 24,
            "rating": 1.0,
            "expected_win_prob": 0.50,
            "rank_points_delta": 0,
            "is_mvp": False,
            "result": "W"
        }
        for i in range(1, 11)
    ]

    valid_m, valid_p, rejects = validate_staging(batch_id, bad_matches, perfs)
    assert len(valid_m) == 0, "Tied match must be rejected"
    assert rejects > 0, "Rejects count must be greater than 0"


def test_etl_idempotency_no_duplicate_insert():
    """Verify re-inserting existing matches/performances with ON CONFLICT DO NOTHING does not inflate tables."""
    count_before_m = query_one("SELECT COUNT(*) AS c FROM fact_match;")["c"]
    count_before_p = query_one("SELECT COUNT(*) AS c FROM fact_player_performance;")["c"]

    # Re-insert existing row 1
    existing_match = query_one("SELECT * FROM fact_match LIMIT 1;")
    insert_sql = """
        INSERT INTO fact_match (
            match_id, match_ts, time_key, tournament_key, game_key, map_key,
            team1_key, team2_key, winner_team_key, team1_score, team2_score,
            total_rounds, duration_min, stage
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (match_id, match_ts) DO NOTHING;
    """
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(insert_sql, (
                existing_match["match_id"], existing_match["match_ts"], existing_match["time_key"],
                existing_match["tournament_key"], existing_match["game_key"], existing_match["map_key"],
                existing_match["team1_key"], existing_match["team2_key"], existing_match["winner_team_key"],
                existing_match["team1_score"], existing_match["team2_score"], existing_match["total_rounds"],
                existing_match["duration_min"], existing_match["stage"]
            ))
        conn.commit()

    count_after_m = query_one("SELECT COUNT(*) AS c FROM fact_match;")["c"]
    count_after_p = query_one("SELECT COUNT(*) AS c FROM fact_player_performance;")["c"]

    assert count_after_m == count_before_m == 6000, "Match count must remain exactly 6,000"
    assert count_after_p == count_before_p == 60000, "Performance count must remain exactly 60,000"
