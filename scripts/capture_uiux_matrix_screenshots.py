#!/usr/bin/env python3
"""
Senior UI/UX Visual Evidence Capture Script.
Captures high-resolution authentic screenshots across all routes and breakpoints:
- 1672x941 (Exact Reference Screenshot geometry)
- 1440x900 (Standard Widescreen Desktop)
- 1366x768 (Standard Enterprise Laptop)
- 390x844 (Mobile iPhone standard)
"""

import os
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
OUTPUT_DIRS = [
    Path("reports/uiux/screenshots"),
    Path("delivery/evidence/product_ui"),
]
for d in OUTPUT_DIRS:
    d.mkdir(parents=True, exist_ok=True)

def save_screenshot(page, filename, full_page=False):
    for d in OUTPUT_DIRS:
        page.screenshot(path=str(d / filename), full_page=full_page)
    print(f"  [✓] Captured {filename}")

def main():
    print(f"[*] Starting Senior UI/UX Screenshot Verification against {BASE_URL}")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # -------------------------------------------------------------
        # 1. PRIMARY REFERENCE GEOMETRY: 1672x941
        # -------------------------------------------------------------
        print("\n=== Capturing 1672x941 Exact Reference Geometry ===")
        ctx_ref = browser.new_context(
            viewport={"width": 1672, "height": 941},
            device_scale_factor=1,
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) MATCH-INTEL-Reference"
        )
        page_ref = ctx_ref.new_page()

        # Login
        page_ref.goto(f"{BASE_URL}/login", wait_until="domcontentloaded", timeout=15000)
        time.sleep(1.0)
        save_screenshot(page_ref, "01_login_1672x941.png")

        # Authenticate
        page_ref.fill('input[type="text"]', "admin_demo")
        page_ref.fill('input[type="password"]', "DemoSecurePass2026!")
        page_ref.click('button[type="submit"]')
        page_ref.wait_for_selector("text=Overview", timeout=15000)
        time.sleep(1.5)

        # PLAYER PROFILE CENTERPIECE at 1672x941
        print("  [*] Navigating to Player Profile Centerpiece (/players/1)...")
        page_ref.goto(f"{BASE_URL}/players/1", wait_until="domcontentloaded", timeout=15000)
        time.sleep(2.5) # allow SVG charts and metrics to render
        save_screenshot(page_ref, "PLAYER_PROFILE_MATCH_INTEL_1672x941.png")
        save_screenshot(page_ref, "04_player_profile_1672x941.png")

        # Open Match Detail Drawer
        match_row = page_ref.locator("table tbody tr").first
        if match_row.is_visible():
            match_row.click()
            time.sleep(1.2)
            save_screenshot(page_ref, "PLAYER_PROFILE_MATCH_DRAWER_1672x941.png")
            # Close drawer
            page_ref.keyboard.press("Escape")
            time.sleep(0.5)

        # -------------------------------------------------------------
        # 2. STANDARD DESKTOP: 1440x900 & 1366x768
        # -------------------------------------------------------------
        print("\n=== Capturing Standard Desktop (1440x900 & 1366x768) ===")
        ctx_desktop = browser.new_context(
            viewport={"width": 1440, "height": 900},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) MATCH-INTEL-Desktop"
        )
        page_desk = ctx_desktop.new_page()

        # Login
        page_desk.goto(f"{BASE_URL}/login", wait_until="domcontentloaded", timeout=15000)
        page_desk.fill('input[type="text"]', "admin_demo")
        page_desk.fill('input[type="password"]', "DemoSecurePass2026!")
        page_desk.click('button[type="submit"]')
        page_desk.wait_for_selector("text=Overview", timeout=15000)
        time.sleep(1.5)

        routes = [
            ("02_overview", "/"),
            ("03_leaderboards", "/leaderboards"),
            ("04_players_directory", "/players"),
            ("04_player_profile", "/players/1"),
            ("05_teams_directory", "/teams"),
            ("05_team_comparison", "/teams/compare?team_a=1&team_b=2"),
            ("06_tournaments", "/tournaments"),
            ("06_tournament_detail", "/tournaments/1"),
            ("07_time_analysis", "/time-analysis"),
            ("08_integrity_alerts", "/integrity"),
            ("09_data_imports", "/imports"),
            ("10_warehouse_olap", "/warehouse"),
            ("11_api_exports", "/exports"),
            ("12_settings", "/settings"),
            ("13_admin_console", "/admin"),
            ("14_help_glossary", "/help"),
            ("15_design_gallery", "/_design"),
        ]

        for name, path in routes:
            page_desk.goto(f"{BASE_URL}{path}", wait_until="domcontentloaded", timeout=15000)
            time.sleep(1.5)
            save_screenshot(page_desk, f"{name}_1440x900.png")

        # Capture 1366x768 laptop viewport as well
        page_desk.set_viewport_size({"width": 1366, "height": 768})
        time.sleep(0.5)
        for name, path in [("02_overview", "/"), ("04_player_profile", "/players/1"), ("03_leaderboards", "/leaderboards")]:
            page_desk.goto(f"{BASE_URL}{path}", wait_until="domcontentloaded", timeout=15000)
            time.sleep(1.5)
            save_screenshot(page_desk, f"{name}_1366x768.png")

        # -------------------------------------------------------------
        # 3. MOBILE VIEWPORT: 390x844
        # -------------------------------------------------------------
        print("\n=== Capturing Mobile Viewport (390x844) ===")
        ctx_mobile = browser.new_context(
            viewport={"width": 390, "height": 844},
            user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) MATCH-INTEL-Mobile",
            is_mobile=True,
            has_touch=True,
        )
        page_mobile = ctx_mobile.new_page()

        # Login mobile
        page_mobile.goto(f"{BASE_URL}/login", wait_until="domcontentloaded", timeout=15000)
        time.sleep(1.0)
        save_screenshot(page_mobile, "01_login_390x844.png")

        page_mobile.fill('input[type="text"]', "admin_demo")
        page_mobile.fill('input[type="password"]', "DemoSecurePass2026!")
        page_mobile.click('button[type="submit"]')
        page_mobile.wait_for_selector("text=Overview", timeout=15000)
        time.sleep(1.5)

        mobile_routes = [
            ("02_overview", "/"),
            ("03_leaderboards", "/leaderboards"),
            ("04_player_profile", "/players/1"),
            ("05_team_comparison", "/teams/compare?team_a=1&team_b=2"),
            ("08_integrity_alerts", "/integrity"),
            ("10_warehouse_olap", "/warehouse"),
        ]

        for name, path in mobile_routes:
            page_mobile.goto(f"{BASE_URL}{path}", wait_until="domcontentloaded", timeout=15000)
            time.sleep(1.5)
            save_screenshot(page_mobile, f"{name}_390x844.png")

        print("\n[✓] All high-resolution authentic visual captures successfully completed!")
        browser.close()

if __name__ == "__main__":
    main()
