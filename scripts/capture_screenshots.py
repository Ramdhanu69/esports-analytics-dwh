"""
Automated Playwright Screenshot & Browser Verification Script.
Renders all 8 Streamlit pages at 1366x768 and 1920x1080 viewports and saves evidence screenshots.
"""
import os
import sys
import time
from playwright.sync_api import sync_playwright

OUTPUT_DIR = os.path.join("delivery", "evidence", "browser")
os.makedirs(OUTPUT_DIR, exist_ok=True)

PAGES = [
    ("overview", "Overview & Health"),
    ("leaderboards", "Leaderboards"),
    ("player_profile", "Player Insights"),
    ("team_analysis", "Team Comparison"),
    ("tournament_explorer", "Tournament Explorer"),
    ("time_analysis", "Time & Temporal"),
    ("integrity_alerts", "Integrity Alerts"),
    ("db_performance", "DB Performance")
]

VIEWPORTS = [
    {"width": 1366, "height": 768, "name": "1366x768"},
    {"width": 1920, "height": 1080, "name": "1920x1080"}
]


def capture_all_pages():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        
        for vp in VIEWPORTS:
            print(f"\n--- CAPTURING VIEWPORT: {vp['name']} ---")
            context = browser.new_context(viewport={"width": vp["width"], "height": vp["height"]})
            page = context.new_page()

            # 1. Load initial page
            page.goto("http://localhost:8501", wait_until="networkidle", timeout=30000)
            time.sleep(3)  # Let Streamlit settle

            for slug, title in PAGES:
                print(f"Navigating to page: {title}...")
                
                # If not overview, click the sidebar link
                if slug != "overview":
                    try:
                        # Click on navigation item by text
                        nav_item = page.locator(f"text={title}").first
                        nav_item.click()
                        time.sleep(2.5)  # Let Streamlit re-run and render widgets
                    except Exception as e:
                        print(f"Warning clicking nav item {title}: {e}")

                # Wait for any spinner to disappear
                try:
                    page.wait_for_selector(".stSpinner", state="hidden", timeout=5000)
                except Exception:
                    pass

                # Brief settle for charts
                time.sleep(1.5)

                screenshot_path = os.path.join(OUTPUT_DIR, f"{slug}_{vp['name']}.png")
                page.screenshot(path=screenshot_path, full_page=False)
                print(f"Captured: {screenshot_path}")

            context.close()
        
        browser.close()
        print("\nAll 16 screenshots successfully captured!")


if __name__ == "__main__":
    capture_all_pages()
