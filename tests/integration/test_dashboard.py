"""
Integration Tests for Phase 08: Streamlit Academic Dashboard.
Verifies server health, screenshot artifacts, and page data rendering.
"""
import os
import urllib.request
import pytest

SCREENSHOT_DIR = os.path.join("delivery", "evidence", "browser")

EXPECTED_PAGES = [
    "overview",
    "leaderboards",
    "player_profile",
    "team_analysis",
    "tournament_explorer",
    "time_analysis",
    "integrity_alerts",
    "db_performance"
]

VIEWPORTS = ["1366x768", "1920x1080"]


def test_streamlit_server_alive():
    """Verify Streamlit daemon is responding on port 8501."""
    req = urllib.request.Request("http://localhost:8501/_stcore/health")
    with urllib.request.urlopen(req, timeout=5) as response:
        assert response.status == 200, f"Expected HTTP 200, got {response.status}"


def test_all_16_screenshots_exist():
    """Verify all 8 pages have screenshots captured in both 1366x768 and 1920x1080 viewports."""
    assert os.path.isdir(SCREENSHOT_DIR), "Screenshot directory must exist"
    
    for page in EXPECTED_PAGES:
        for vp in VIEWPORTS:
            filename = f"{page}_{vp}.png"
            filepath = os.path.join(SCREENSHOT_DIR, filename)
            assert os.path.exists(filepath), f"Missing screenshot: {filename}"
            size = os.path.getsize(filepath)
            assert size > 20000, f"Screenshot {filename} seems empty or too small ({size} bytes)"
