"""
Captures live 1080p screenshots and real API/WebSocket telemetry from the
running EyeROV Equipment Tracker application using Playwright + local Chrome.
Leaves the database clean (removes temporary EyeROV TUNA-05 asset after capture).
"""

import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

APP_URL = os.environ.get("EYEROV_APP_URL", "http://localhost:5174")
API_URL = os.environ.get("EYEROV_API_URL", "http://127.0.0.1:4001")
DEMO_EMAIL = os.environ.get("DEMO_USER_EMAIL", "operator@eyerov.local")
OUT_DIR = Path(__file__).parent / "assets"

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_browser_executable() -> str | None:
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    return None


def fetch_health_and_401() -> dict:
    with urllib.request.urlopen(f"{API_URL}/api/health", timeout=5) as resp:
        health = json.loads(resp.read().decode("utf-8"))

    with urllib.request.urlopen(f"{API_URL}/api/equipment", timeout=5) as resp:
        eq = json.loads(resp.read().decode("utf-8"))

    unauth_status = None
    unauth_body = {}
    req = urllib.request.Request(
        f"{API_URL}/api/equipment",
        data=json.dumps({"name": "Probe", "type": "ROV", "status": "AVAILABLE"}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        urllib.request.urlopen(req, timeout=5)
    except urllib.error.HTTPError as e:
        unauth_status = e.code
        unauth_body = json.loads(e.read().decode("utf-8"))

    return {
        "health": health,
        "initial_count": eq.get("count", 0),
        "initial_summary": eq.get("summary", {}),
        "unauth_post": {"status": unauth_status, "body": unauth_body},
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    telemetry = fetch_health_and_401()

    exe = find_browser_executable()
    launch_kwargs = {"headless": True}
    if exe:
        launch_kwargs["executable_path"] = exe

    captured_ws_events: list[dict] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(**launch_kwargs)

        # ---- Context A: Operator Tab (Primary) ----
        ctx_a = browser.new_context(viewport={"width": 1440, "height": 840}, device_scale_factor=1.5)
        page_a = ctx_a.new_page()
        page_a.goto(APP_URL, wait_until="networkidle")
        page_a.wait_for_timeout(1200)

        # Wait until live WS badge appears connected
        page_a.wait_for_selector("text=Live Sync Connected", timeout=10000)
        page_a.wait_for_timeout(400)
        page_a.screenshot(path=str(OUT_DIR / "01_readonly_dashboard.png"))

        # Open Operator Sign In modal and click Quick Fill (password remains masked)
        page_a.get_by_role("button", name="Operator Sign In").click()
        page_a.wait_for_selector("#auth-email", timeout=5000)
        page_a.get_by_role("button", name="Quick Fill").click()
        page_a.wait_for_timeout(400)
        page_a.screenshot(path=str(OUT_DIR / "02_auth_modal_quickfill.png"))

        # Submit login
        page_a.get_by_role("button", name="Sign In to Console").click()
        page_a.wait_for_selector("text=Sign out", timeout=10000)
        page_a.wait_for_timeout(600)
        page_a.screenshot(path=str(OUT_DIR / "03_authenticated_dashboard.png"))

        # Cleanup any leftover EyeROV TUNA-05 from a prior run
        existing_rows = page_a.locator("tr", has_text="EyeROV TUNA-05")
        if existing_rows.count() > 0:
            existing_rows.first.get_by_role("button", name="Delete EyeROV TUNA-05").click()
            page_a.get_by_role("button", name="Delete Asset").click()
            page_a.wait_for_timeout(600)

        # Open Add Equipment modal and fill EyeROV TUNA-05
        page_a.get_by_role("button", name="Add Equipment").click()
        page_a.wait_for_selector("#eq-name", timeout=5000)
        page_a.fill("#eq-name", "EyeROV TUNA-05")
        page_a.select_option("#eq-type", "ROV")
        page_a.select_option("#eq-status", "AVAILABLE")
        page_a.fill("#eq-serial", "ER-TUNA-2026-005")
        page_a.fill("#eq-notes", "Depth rating 150m; 48V Li-Ion bay checked and ready for launch.")
        page_a.wait_for_timeout(400)
        page_a.screenshot(path=str(OUT_DIR / "04_add_modal_filled.png"))

        # Create equipment
        page_a.get_by_role("button", name="Create Equipment").click()
        page_a.wait_for_selector("text=EyeROV TUNA-05", timeout=10000)
        page_a.wait_for_timeout(350)
        page_a.screenshot(path=str(OUT_DIR / "05_created_in_table.png"))

        # Search & filter
        page_a.fill('input[aria-label="Search equipment"]', "TUNA")
        page_a.select_option('select[aria-label="Filter by equipment type"]', "ROV")
        page_a.wait_for_timeout(400)
        page_a.screenshot(path=str(OUT_DIR / "06_search_filter.png"))

        # Cards view
        page_a.get_by_role("button", name="Card view").click()
        page_a.wait_for_timeout(400)
        page_a.screenshot(path=str(OUT_DIR / "07_cards_view.png"))

        # Reset back to Table view + reset filters for Edit & Multi-Tab demo
        page_a.get_by_role("button", name="Table view").click()
        reset_btn = page_a.get_by_role("button", name="Reset")
        if reset_btn.count() > 0:
            reset_btn.click()
        page_a.wait_for_timeout(400)

        # Edit EyeROV TUNA-05
        row_tuna05 = page_a.locator("tr", has_text="EyeROV TUNA-05").first
        row_tuna05.get_by_role("button", name="Edit EyeROV TUNA-05").click()
        page_a.wait_for_selector("#eq-notes", timeout=5000)
        page_a.fill("#eq-notes", "Depth rating 150m; 48V Li-Ion bay tested — cleared for harbor inspection.")
        page_a.wait_for_timeout(350)
        page_a.screenshot(path=str(OUT_DIR / "08_edit_modal.png"))
        page_a.get_by_role("button", name="Save Changes").click()
        page_a.wait_for_timeout(500)

        # ---- Context B: Second Independent Tab (Viewer, Read-Only) ----
        ctx_b = browser.new_context(viewport={"width": 1280, "height": 840}, device_scale_factor=1.5)
        page_b = ctx_b.new_page()

        # Listen to real incoming WebSocket frames on Tab B
        def on_ws(ws):
            def on_frame(payload):
                try:
                    data = json.loads(payload)
                    if data.get("event", "").startswith("equipment:"):
                        captured_ws_events.append(data)
                except Exception:
                    pass
            ws.on("framereceived", on_frame)

        page_b.on("websocket", on_ws)
        page_b.goto(APP_URL, wait_until="networkidle")
        page_b.wait_for_selector("text=Live Sync Connected", timeout=10000)
        page_b.wait_for_timeout(800)

        # Resize Tab A slightly to match side-by-side framing cleanly
        page_a.set_viewport_size({"width": 1280, "height": 840})
        page_a.wait_for_timeout(500)

        # Scroll both tabs to top and dismiss any old toasts before BEFORE capture
        page_a.evaluate("window.scrollTo(0, 0)")
        page_b.evaluate("window.scrollTo(0, 0)")
        page_a.wait_for_timeout(350)
        page_a.screenshot(path=str(OUT_DIR / "09_multitab_before_a.png"))
        page_b.screenshot(path=str(OUT_DIR / "09_multitab_before_b.png"))

        # CLICK 1-CLICK QUICK STATUS "DEPL" IN TAB A -> WATCH TAB B UPDATE INSTANTLY!
        row_a = page_a.locator("tr", has_text="EyeROV TUNA-05").first
        row_a.get_by_role("button", name="DEPL").click()

        # Capture Tab B immediately while cyan flash highlight + LIVE toast are visible!
        page_b.wait_for_timeout(280)
        page_b.screenshot(path=str(OUT_DIR / "10_multitab_after_b.png"))
        page_a.screenshot(path=str(OUT_DIR / "10_multitab_after_a.png"))

        # Ensure EyeROV TUNA-05 is actually DEPLOYED now, and wait for WS frame
        deadline = time.time() + 4
        while time.time() < deadline and not any(e.get("event") == "equipment:updated" for e in captured_ws_events):
            page_b.wait_for_timeout(100)

        # Back to wide viewport on Tab A for Delete confirmation
        page_a.set_viewport_size({"width": 1440, "height": 840})
        page_a.wait_for_timeout(400)
        row_a = page_a.locator("tr", has_text="EyeROV TUNA-05").first
        row_a.get_by_role("button", name="Delete EyeROV TUNA-05").click()
        page_a.wait_for_selector("text=Delete Equipment", timeout=5000)
        page_a.wait_for_timeout(350)
        page_a.screenshot(path=str(OUT_DIR / "11_delete_confirm_modal.png"))

        page_a.get_by_role("button", name="Delete Asset").click()
        page_a.wait_for_timeout(600)
        page_a.screenshot(path=str(OUT_DIR / "12_after_delete.png"))

        ctx_b.close()
        ctx_a.close()
        browser.close()

    telemetry["ws_events"] = captured_ws_events
    telemetry["demo_email"] = DEMO_EMAIL
    (OUT_DIR / "live_data.json").write_text(json.dumps(telemetry, indent=2), encoding="utf-8")

    # Verify DB returned cleanly to initial count
    final_health = fetch_health_and_401()
    print(f"[capture] Done! Screenshots saved to {OUT_DIR}")
    print(f"[capture] Initial count={telemetry['initial_count']}, Final count={final_health['initial_count']}")
    print(f"[capture] Captured {len(captured_ws_events)} real WS equipment events")


if __name__ == "__main__":
    main()
