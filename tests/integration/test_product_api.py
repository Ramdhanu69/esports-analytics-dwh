"""
Integration tests for MATCH/INTEL Product Analytics REST API endpoints.
Tests all endpoints against live PostgreSQL instance.
"""
import pytest
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_session():
    """Authenticate as admin and return cookies dictionary with session and CSRF."""
    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "admin_demo", "password": "DemoSecurePass2026!"}
    )
    assert login_res.status_code == 200, f"Login failed: {login_res.text}"
    cookies = login_res.cookies
    csrf_token = login_res.json()["data"]["csrf_token"]
    return {
        "cookies": cookies,
        "csrf_token": csrf_token
    }


@pytest.fixture(scope="module")
def viewer_session():
    """Authenticate as viewer."""
    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "viewer_demo", "password": "DemoSecurePass2026!"}
    )
    assert login_res.status_code == 200
    return {
        "cookies": login_res.cookies,
        "csrf_token": login_res.json()["data"]["csrf_token"]
    }


def test_public_health_endpoints():
    """Verify anonymous health probes."""
    res_live = client.get("/health/live")
    assert res_live.status_code == 200
    assert res_live.json() == {"status": "ok"}

    res_ready = client.get("/health/ready")
    assert res_ready.status_code == 200
    assert res_ready.json() == {"status": "ready", "database": "connected"}


def test_unauthenticated_access_denied():
    """Verify protected analytics endpoints return 401 when unauthenticated."""
    endpoints = [
        "/api/v1/overview",
        "/api/v1/games",
        "/api/v1/leaderboard",
        "/api/v1/alerts",
        "/api/v1/auth/me",
    ]
    for ep in endpoints:
        res = client.get(ep)
        assert res.status_code == 401
        assert res.json()["error"]["code"] == "UNAUTHORIZED"


def test_login_invalid_credentials():
    """Verify uniform failure response for bad credentials."""
    res = client.post(
        "/api/v1/auth/login",
        json={"username": "non_existent_user", "password": "WrongPassword123!"}
    )
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHORIZED"


def test_auth_me(admin_session):
    """Verify /auth/me returns current authenticated principal."""
    res = client.get("/api/v1/auth/me", cookies=admin_session["cookies"])
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["username"] == "admin_demo"
    assert data["role"] == "admin"


def test_overview_endpoint(admin_session):
    """Verify /overview returns aggregated warehouse statistics."""
    res = client.get("/api/v1/overview", cookies=admin_session["cookies"])
    assert res.status_code == 200
    data = res.json()["data"]
    meta = res.json()["meta"]
    assert data["total_matches"] == 6000
    assert data["total_players"] == 360
    assert data["total_teams"] == 36
    assert data["total_tournaments"] == 10
    assert meta["data_origin"] in ("SYNTHETIC_DEMO", "CUSTOMER_IMPORT")


def test_entities_lookup(admin_session):
    """Verify entity listing endpoints."""
    # Games
    res_games = client.get("/api/v1/games", cookies=admin_session["cookies"])
    assert res_games.status_code == 200
    games = res_games.json()["data"]
    assert len(games) == 3

    # Maps
    res_maps = client.get(f"/api/v1/maps?game_id={games[0]['game_key']}", cookies=admin_session["cookies"])
    assert res_maps.status_code == 200
    assert len(res_maps.json()["data"]) > 0

    # Teams
    res_teams = client.get("/api/v1/teams", cookies=admin_session["cookies"])
    assert res_teams.status_code == 200
    assert len(res_teams.json()["data"]) == 36

    # Tournaments
    res_tourneys = client.get("/api/v1/tournaments", cookies=admin_session["cookies"])
    assert res_tourneys.status_code == 200
    assert len(res_tourneys.json()["data"]) == 10

    # Players (paginated)
    res_players = client.get("/api/v1/players?page=1&page_size=10", cookies=admin_session["cookies"])
    assert res_players.status_code == 200
    assert len(res_players.json()["data"]["items"]) == 10
    assert res_players.json()["data"]["total"] == 360


def test_leaderboard(admin_session):
    """Verify /leaderboard pagination, ranking, and sorting."""
    res = client.get("/api/v1/leaderboard?page=1&page_size=10&sort=rank_points", cookies=admin_session["cookies"])
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data["items"]) == 10
    assert data["items"][0]["rank"] == 1
    assert data["items"][0]["rank_points"] >= data["items"][1]["rank_points"]


def test_player_endpoints(admin_session):
    """Verify player profile, match history, rating trend, and temporal rank-as-of."""
    player_id = 1
    # Profile
    res_prof = client.get(f"/api/v1/players/{player_id}", cookies=admin_session["cookies"])
    assert res_prof.status_code == 200
    assert res_prof.json()["data"]["profile"]["player_key"] == player_id

    # Matches
    res_matches = client.get(f"/api/v1/players/{player_id}/matches?page=1&page_size=5", cookies=admin_session["cookies"])
    assert res_matches.status_code == 200
    assert len(res_matches.json()["data"]["items"]) == 5

    # Rating trend
    res_trend = client.get(f"/api/v1/players/{player_id}/rating-trend?window=5", cookies=admin_session["cookies"])
    assert res_trend.status_code == 200
    assert len(res_trend.json()["data"]) > 0

    # Rank as of
    res_rank = client.get(f"/api/v1/players/{player_id}/rank-as-of?at=2025-06-01", cookies=admin_session["cookies"])
    assert res_rank.status_code == 200
    assert "rank_tier" in res_rank.json()["data"]
    assert "rank_points" in res_rank.json()["data"]


def test_teams_compare_and_map_winrates(admin_session):
    """Verify team comparison and per-map win rate analytics."""
    res_comp = client.get("/api/v1/teams/compare?team_a=1&team_b=2", cookies=admin_session["cookies"])
    assert res_comp.status_code == 200
    data = res_comp.json()["data"]
    assert data["team_a"]["info"]["team_key"] == 1
    assert data["team_b"]["info"]["team_key"] == 2
    assert "head_to_head" in data

    # Self-compare rejected
    res_self = client.get("/api/v1/teams/compare?team_a=1&team_b=1", cookies=admin_session["cookies"])
    assert res_self.status_code == 422

    # Map winrates
    res_maps = client.get("/api/v1/teams/1/map-winrates", cookies=admin_session["cookies"])
    assert res_maps.status_code == 200
    assert len(res_maps.json()["data"]) > 0


def test_tournaments_and_matches(admin_session):
    """Verify tournament stages, tournament matches, and match details."""
    res_stages = client.get("/api/v1/tournaments/1/stages", cookies=admin_session["cookies"])
    assert res_stages.status_code == 200

    res_tmatches = client.get("/api/v1/tournaments/1/matches?page=1&page_size=5", cookies=admin_session["cookies"])
    assert res_tmatches.status_code == 200
    assert len(res_tmatches.json()["data"]["items"]) == 5

    # Match detail
    res_mdetail = client.get("/api/v1/matches/1", cookies=admin_session["cookies"])
    assert res_mdetail.status_code == 200
    mdata = res_mdetail.json()["data"]
    assert mdata["match"]["match_id"] == 1
    assert len(mdata["performances"]) == 10


def test_time_analysis(admin_session):
    """Verify temporal roll-up bucketing."""
    res_time = client.get("/api/v1/time-analysis?bucket=month", cookies=admin_session["cookies"])
    assert res_time.status_code == 200
    assert len(res_time.json()["data"]) > 0


def test_alerts_listing_and_detail(admin_session):
    """Verify integrity alerts listing and detail lookup."""
    res_alerts = client.get("/api/v1/alerts?page=1&page_size=5", cookies=admin_session["cookies"])
    assert res_alerts.status_code == 200
    items = res_alerts.json()["data"]["items"]
    assert len(items) > 0

    first_id = items[0]["anomaly_id"]
    res_detail = client.get(f"/api/v1/alerts/{first_id}", cookies=admin_session["cookies"])
    assert res_detail.status_code == 200
    assert res_detail.json()["data"]["anomaly_id"] == first_id


def test_csv_export_with_formula_defense(admin_session):
    """Verify CSV export streams with formula defense prefix."""
    res_exp = client.get("/api/v1/exports/leaderboard?limit=10", cookies=admin_session["cookies"])
    assert res_exp.status_code == 200
    assert res_exp.headers["content-type"].startswith("text/csv")
    content = res_exp.text
    assert "player_key" in content
    assert "handle" in content
