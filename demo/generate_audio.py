"""
Generates chapter voiceover audio tracks and an SRT subtitle file.
Tries `edge-tts` neural voice first; automatically falls back to offline
Windows SAPI (`System.Speech`) if network/edge-tts is unavailable.
"""

import asyncio
import json
import subprocess
import wave
from pathlib import Path
import imageio_ffmpeg

DEMO_DIR = Path(__file__).parent
AUDIO_DIR = DEMO_DIR / "audio"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

CHAPTERS = [
    {
        "id": "ch1",
        "title": "Intro & System Architecture",
        "target_duration": 20.0,
        "narration": (
            "Welcome to EyeROV Equipment Tracker — a real-time fleet operations console for underwater robotics teams "
            "managing ROVs, tethers, sonar units, batteries, cameras, and payloads. "
            "Built with React and TypeScript on the frontend, a Fastify and WebSocket backend validated with Zod and JWT auth, "
            "and PostgreSQL for persistent storage, every update syncs live across open tabs."
        ),
        "subtitles": [
            (0.0, 6.8, "EyeROV Equipment Tracker — real-time fleet console for ROVs, tethers, sonar & batteries."),
            (6.8, 13.5, "React 19 + TypeScript UI connects to Fastify 5, Zod validation, JWT auth & WebSockets (/ws)."),
            (13.5, 20.0, "PostgreSQL 16 stores persistent state, with zero-config SQLite mode for local runs."),
        ],
    },
    {
        "id": "ch2",
        "title": "Startup & Health Check",
        "target_duration": 20.0,
        "narration": (
            "Getting started is one command with Docker Compose using the environment template, "
            "or locally with Node twenty-two and zero-config SQLite. "
            "On boot, idempotent migrations and seeding populate twelve realistic EyeROV assets and the demo operator account. "
            "Calling GET api health confirms database connectivity, latency, and active WebSocket clients."
        ),
        "subtitles": [
            (0.0, 6.8, "Start with one command via Docker Compose (.env.example) or locally with npm run dev."),
            (6.8, 13.6, "Idempotent migrations auto-seed 12 EyeROV assets and the non-production demo operator."),
            (13.6, 20.0, "GET /api/health verifies database connectivity, latency, and live WebSocket clients."),
        ],
    },
    {
        "id": "ch3",
        "title": "Operator Authentication",
        "target_duration": 20.0,
        "narration": (
            "Anyone can monitor the live fleet in read-only mode, while every write endpoint requires a signed JWT "
            "and returns four-oh-one without one. "
            "Clicking any action prompts Operator Sign In. "
            "Using Quick Fill populates the non-production demo account, operator at eyerov dot local, "
            "verified with salted scrypt hashing to unlock full fleet control."
        ),
        "subtitles": [
            (0.0, 6.8, "Read-only live view works immediately; write endpoints return 401 without a valid JWT."),
            (6.8, 13.4, "Click Operator Sign In and use Quick Fill for operator@eyerov.local (demo account)."),
            (13.4, 20.0, "Salted scrypt hashing + HS256 JWT unlock full create, edit, status, and delete control."),
        ],
    },
    {
        "id": "ch4",
        "title": "Creating, Filtering & Editing Equipment",
        "target_duration": 30.0,
        "narration": (
            "Let's add a new inspection vehicle: EyeROV TUNA zero five, type ROV, status AVAILABLE, "
            "complete with serial number and depth and battery notes. "
            "Instant search filters across names, types, serials, and notes alongside type and status dropdowns "
            "and a Table or Cards layout toggle. "
            "Opening Edit lets operators refine asset notes or details and persist them immediately."
        ),
        "subtitles": [
            (0.0, 9.5, "Add 'EyeROV TUNA-05' (ROV · AVAILABLE) with serial ER-TUNA-2026-005 & depth/battery notes."),
            (9.5, 20.5, "Search across names, serials & notes; filter by type/status; toggle Table or Cards view."),
            (20.5, 30.0, "Edit any asset via the Zod-validated modal — changes save to SQL and broadcast live."),
        ],
    },
    {
        "id": "ch5",
        "title": "Live Multi-Tab WebSocket Sync",
        "target_duration": 30.0,
        "narration": (
            "Here is real-time sync across two independent browser tabs, both showing Live Sync Connected with two active clients. "
            "In Tab A, one click switches TUNA zero five from AVAILABLE to DEPLOYED. "
            "The Fastify WebSocket hub broadcasts equipment updated over slash ws, "
            "and Tab B immediately flashes cyan, updates its counters, and displays a live toast notification — with zero refresh."
        ),
        "subtitles": [
            (0.0, 9.0, "Two live tabs connected — both show 'Live Sync Connected' with 2 active clients."),
            (9.0, 19.0, "Tab A clicks 1-click DEPL button: EyeROV TUNA-05 transitions AVAILABLE → DEPLOYED."),
            (19.0, 30.0, "Tab B flashes cyan, updates KPI counters & pops a LIVE toast via /ws — zero refresh."),
        ],
    },
    {
        "id": "ch6",
        "title": "Deletion, Roadmap & Wrap-Up",
        "target_duration": 20.0,
        "narration": (
            "Removing a test unit opens a confirmation modal and broadcasts equipment deleted to every connected tab. "
            "For full transparency, CSV manifest export and a persistent Live Ops Log are not built in yet and make great next enhancements. "
            "Run docker compose up dash dash build or npm run dev to launch EyeROV Equipment Tracker."
        ),
        "subtitles": [
            (0.0, 6.8, "Delete uses a confirmation modal and broadcasts equipment:deleted to every tab."),
            (6.8, 13.6, "Roadmap note: CSV manifest export & persistent Live Ops Log are optional future additions."),
            (13.6, 20.0, "Launch with `docker compose up --build` or `npm run dev`. Thanks for watching!"),
        ],
    },
]


def format_srt_time(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def get_audio_duration(path: Path) -> float:
    if path.suffix.lower() == ".wav":
        with wave.open(str(path), "rb") as wf:
            return wf.getnframes() / float(wf.getframerate())
    proc = subprocess.run(
        [FFMPEG, "-i", str(path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    import re
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", proc.stderr)
    if m:
        return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    return 0.0


async def synthesize_edge_tts(text: str, out_mp3: Path) -> bool:
    try:
        import edge_tts
        communicate = edge_tts.Communicate(text, voice="en-US-AndrewNeural", rate="+4%")
        await communicate.save(str(out_mp3))
        return out_mp3.exists() and out_mp3.stat().st_size > 1000
    except Exception as exc:
        print(f"[audio] edge-tts unavailable ({exc}), falling back to Windows SAPI")
        return False


def synthesize_windows_sapi(text: str, out_wav: Path) -> None:
    safe_text = text.replace("'", "''")
    ps = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        "try { $s.SelectVoice('Microsoft David Desktop') } catch {}; "
        "$s.Rate = 1; "
        f"$s.SetOutputToWaveFile('{str(out_wav)}'); "
        f"$s.Speak('{safe_text}'); "
        "$s.Dispose();"
    )
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)


def normalize_to_wav(src: Path, dst_wav: Path, target_duration: float) -> float:
    """Convert any audio to 44.1kHz stereo WAV, padding with silence (or lightly speeding up if too long)."""
    raw_dur = get_audio_duration(src)
    max_speech = target_duration - 0.8
    filters = ["aresample=44100"]
    if raw_dur > max_speech and raw_dur > 0:
        tempo = min(raw_dur / max_speech, 1.35)
        filters.insert(0, f"atempo={tempo:.3f}")
    filters.append(f"apad=whole_dur={target_duration:.3f}")

    subprocess.run(
        [
            FFMPEG, "-y", "-i", str(src),
            "-af", ",".join(filters),
            "-t", f"{target_duration:.3f}",
            "-ac", "2", "-ar", "44100",
            str(dst_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return raw_dur


async def main() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    use_edge = True
    manifest = []
    srt_lines = []
    srt_idx = 1
    cursor = 0.0

    for ch in CHAPTERS:
        raw_mp3 = AUDIO_DIR / f"{ch['id']}_raw.mp3"
        raw_wav = AUDIO_DIR / f"{ch['id']}_raw.wav"
        final_wav = AUDIO_DIR / f"{ch['id']}.wav"

        src_file = None
        if use_edge:
            ok = await synthesize_edge_tts(ch["narration"], raw_mp3)
            if ok:
                src_file = raw_mp3
            else:
                use_edge = False

        if src_file is None:
            synthesize_windows_sapi(ch["narration"], raw_wav)
            src_file = raw_wav

        raw_dur = normalize_to_wav(src_file, final_wav, ch["target_duration"])
        print(f"[audio] {ch['id']} ({ch['title']}): raw={raw_dur:.1f}s -> slot={ch['target_duration']:.1f}s ({'edge-tts' if src_file == raw_mp3 else 'sapi'})")

        manifest.append({
            "id": ch["id"],
            "title": ch["title"],
            "start": cursor,
            "duration": ch["target_duration"],
            "wav": str(final_wav),
            "subtitles": ch["subtitles"],
        })

        for s_start, s_end, s_text in ch["subtitles"]:
            srt_lines.append(str(srt_idx))
            srt_lines.append(f"{format_srt_time(cursor + s_start)} --> {format_srt_time(cursor + s_end)}")
            srt_lines.append(s_text)
            srt_lines.append("")
            srt_idx += 1

        cursor += ch["target_duration"]

    # Concatenate all chapters into single master narration WAV
    concat_list = AUDIO_DIR / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{Path(m['wav']).as_posix()}'" for m in manifest),
        encoding="utf-8",
    )
    master_wav = AUDIO_DIR / "master.wav"
    subprocess.run(
        [
            FFMPEG, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
            "-c:a", "pcm_s16le", str(master_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    (DEMO_DIR / "eyerov-walkthrough.srt").write_text("\n".join(srt_lines), encoding="utf-8")
    (AUDIO_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"[audio] Master track ready: {master_wav} ({cursor:.1f}s total)")


if __name__ == "__main__":
    asyncio.run(main())
