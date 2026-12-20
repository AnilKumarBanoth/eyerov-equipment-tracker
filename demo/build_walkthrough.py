"""
Single-command repeatable walkthrough video builder for EyeROV Equipment Tracker.
Usage:
    python demo/build_walkthrough.py

Requires the backend API and frontend dev server running (override URLs with
EYEROV_APP_URL and EYEROV_API_URL environment variables).
"""

import subprocess
import sys
from pathlib import Path

DEMO_DIR = Path(__file__).parent


def run_step(label: str, script: str) -> None:
    print(f"\n=== [{label}] Running {script} ===")
    subprocess.run([sys.executable, str(DEMO_DIR / script)], check=True)


def main() -> None:
    run_step("1/3 CAPTURE", "capture_assets.py")
    run_step("2/3 AUDIO", "generate_audio.py")
    run_step("3/3 RENDER", "render_video.py")
    print("\n[done] Walkthrough video generated at demo/walkthrough.mp4 (script: demo/narration.md)")


if __name__ == "__main__":
    main()
