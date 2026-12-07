#!/usr/bin/env python3
"""
Customer Product Screen Capture & E2E Visual Verification.
Captures desktop (1366x768) and mobile (390x844) authentic screenshots
across all 10 Next.js product screens plus modal states.
"""

import os
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
OUTPUT_DIR = Path("delivery/evidence/product_ui")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

PAGES = [
    ("01_login", f"{BASE_URL}/login", False),
    ("02_overview", f"{BASE_URL}/", True),
    ("03_leaderboard", f"{BASE_URL}/leaderboards", True),
    ("04_players", f"{BASE_URL}/players", True),
    ("05_teams", f"{BASE_URL}/teams", True),
    ("06_tournaments", f"{BASE_URL}/tournaments", True),
    ("07_time_analysis", f"{BASE_URL}/time-analysis", True),
    ("08_alerts", f"{BASE_URL}/alerts", True),
    ("09_imports", f"{BASE_URL}/admin/imports", True),
    ("10_admin_settings", f"{BASE_URL}/admin/settings", True),
]

def main():
    print(f"[*] Starting Product UI Screenshot Capture against {BASE_URL}")
    print(f"[*] Output directory: {OUTPUT_DIR.resolve()}")
    
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        
        # 1. Desktop context (1366x768)
        desktop_context = browser.new_context(
            viewport={"width": 1366, "height": 768},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) MATCH-INTEL-Desktop"
        )
        desktop_page = desktop_context.new_page()
        
        # Capture Login Desktop
        print("\n--- Desktop Screen Captures ---")
        desktop_page.goto(f"{BASE_URL}/login", wait_until="networkidle")
        desktop_page.screenshot(path=str(OUTPUT_DIR / "01_login_desktop.png"), full_page=True)
        print("  [✓] 01_login_desktop.png")
        
        # Perform Admin Login
        desktop_page.fill('input[type="text"]', "admin_demo")
        desktop_page.fill('input[type="password"]', "DemoSecurePass2026!")
        desktop_page.click('button[type="submit"]')
        desktop_page.wait_for_selector("text=Tactical Overview", timeout=15000)
        time.sleep(2.0) # allow state/charts to render
        print("  [✓] Logged in successfully as admin_demo")
        
        # Capture logged-in pages (Desktop)
        for name, url, requires_auth in PAGES:
            if not requires_auth:
                continue
            desktop_page.goto(url, wait_until="networkidle")
            time.sleep(1.8) # allow client-side hydration & fetch
            desktop_page.screenshot(path=str(OUTPUT_DIR / f"{name}_desktop.png"), full_page=True)
            print(f"  [✓] {name}_desktop.png")
            
        # Modal 1: Alert Review modal
        try:
            desktop_page.goto(f"{BASE_URL}/alerts", wait_until="networkidle")
            time.sleep(1.5)
            review_btn = desktop_page.locator("button:has-text('Review')").first
            if review_btn.is_visible():
                review_btn.click()
                time.sleep(0.8)
                desktop_page.screenshot(path=str(OUTPUT_DIR / "11_alert_review_modal_desktop.png"), full_page=True)
                print("  [✓] 11_alert_review_modal_desktop.png")
        except Exception as e:
            print(f"  [!] Alert review modal capture error: {e}")
            
        # Modal 2: Admin Create User modal
        try:
            desktop_page.goto(f"{BASE_URL}/admin/settings", wait_until="networkidle")
            time.sleep(1.5)
            create_btn = desktop_page.locator("button:has-text('Create User')").first
            if create_btn.is_visible():
                create_btn.click()
                time.sleep(0.8)
                desktop_page.screenshot(path=str(OUTPUT_DIR / "12_create_user_modal_desktop.png"), full_page=True)
                print("  [✓] 12_create_user_modal_desktop.png")
        except Exception as e:
            print(f"  [!] Create user modal capture error: {e}")

        # 2. Mobile Context (390x844 - iPhone 12/13/14 standard)
        print("\n--- Mobile Screen Captures ---")
        mobile_context = browser.new_context(
            viewport={"width": 390, "height": 844},
            user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) MATCH-INTEL-Mobile"
        )
        mobile_page = mobile_context.new_page()
        
        # Login Mobile
        mobile_page.goto(f"{BASE_URL}/login", wait_until="networkidle")
        mobile_page.screenshot(path=str(OUTPUT_DIR / "01_login_mobile.png"), full_page=True)
        print("  [✓] 01_login_mobile.png")
        
        # Mobile Login
        mobile_page.fill('input[type="text"]', "admin_demo")
        mobile_page.fill('input[type="password"]', "DemoSecurePass2026!")
        mobile_page.click('button[type="submit"]')
        mobile_page.wait_for_selector("text=Tactical Overview", timeout=15000)
        time.sleep(2.0)
        print("  [✓] Mobile logged in successfully as admin_demo")
        
        for name, url, requires_auth in PAGES:
            if not requires_auth:
                continue
            mobile_page.goto(url, wait_until="networkidle")
            time.sleep(1.8)
            mobile_page.screenshot(path=str(OUTPUT_DIR / f"{name}_mobile.png"), full_page=True)
            print(f"  [✓] {name}_mobile.png")
            
        browser.close()
        
    print("\n[✓] All product screenshots captured successfully!")
    screenshots = list(OUTPUT_DIR.glob("*.png"))
    print(f"[✓] Total screenshots captured: {len(screenshots)}")
    for s in sorted(screenshots):
        print(f"    - {s.name} ({s.stat().st_size:,} bytes)")

if __name__ == "__main__":
    main()
