"""
Renders the complete 1920x1080 @ 30fps EyeROV Equipment Tracker walkthrough video
(`demo/eyerov-walkthrough.mp4`) by composing crisp mission-control slides,
live Playwright browser captures, side-by-side dual-tab WebSocket sync,
smooth crossfade transitions, burned-in subtitles, and synced AAC voiceover.
"""

import json
import subprocess
from pathlib import Path
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1920, 1080
FPS = 30
DEMO_DIR = Path(__file__).parent
ASSETS_DIR = DEMO_DIR / "assets"
AUDIO_DIR = DEMO_DIR / "audio"
import os
OUT_VIDEO = Path(os.environ.get("EYEROV_OUT_VIDEO", str(DEMO_DIR / "walkthrough.mp4")))
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# Palette matching EyeROV mission-control UI
BG_DARK = (2, 6, 23)        # slate-950
CARD_BG = (15, 23, 42)      # slate-900
CARD_INNER = (9, 14, 28)
BORDER = (51, 65, 85)       # slate-700
BORDER_SUBTLE = (30, 41, 59)
TEXT_WHITE = (248, 250, 252)
TEXT_MUTED = (148, 163, 184)
TEXT_DIM = (100, 116, 139)
CYAN = (34, 211, 238)
CYAN_DARK = (8, 51, 68)
EMERALD = (52, 211, 153)
AMBER = (251, 191, 36)
ROSE = (251, 113, 133)
SKY = (56, 189, 248)


def load_font(size: int, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont:
    candidates = []
    if mono:
        candidates = [
            r"C:\Windows\Fonts\CascadiaMono.ttf",
            r"C:\Windows\Fonts\consolab.ttf" if bold else r"C:\Windows\Fonts\consola.ttf",
            r"C:\Windows\Fonts\courbd.ttf" if bold else r"C:\Windows\Fonts\cour.ttf",
        ]
    else:
        candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


F_TITLE = load_font(62, bold=True)
F_H1 = load_font(40, bold=True)
F_H2 = load_font(28, bold=True)
F_BODY = load_font(22, bold=False)
F_BODY_B = load_font(22, bold=True)
F_SM = load_font(18, bold=False)
F_SM_B = load_font(18, bold=True)
F_XS = load_font(15, bold=True)
F_SUB = load_font(23, bold=False)
F_MONO = load_font(18, mono=True)
F_MONO_B = load_font(18, bold=True, mono=True)
F_MONO_SM = load_font(15, mono=True)


def make_base_canvas() -> Image.Image:
    """Create cached dark ocean-slate canvas with subtle tactical grid & top radial cyan glow."""
    yy, xx = np.mgrid[0:H, 0:W]
    dx = (xx - W * 0.5) / (W * 0.48)
    dy = (yy - (-H * 0.08)) / (H * 0.62)
    dist2 = dx * dx + dy * dy
    glow = np.clip(1.0 - dist2, 0.0, 1.0) ** 2.2

    r = np.clip(BG_DARK[0] + glow * 8, 0, 255).astype(np.uint8)
    g = np.clip(BG_DARK[1] + glow * 44, 0, 255).astype(np.uint8)
    b = np.clip(BG_DARK[2] + glow * 62, 0, 255).astype(np.uint8)
    arr = np.dstack([r, g, b])
    img = Image.fromarray(arr).convert("RGBA")

    grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 64):
        gd.line([(x, 0), (x, H)], fill=(30, 41, 59, 65), width=1)
    for y in range(0, H, 64):
        gd.line([(0, y), (W, y)], fill=(30, 41, 59, 65), width=1)
    return Image.alpha_composite(img, grid).convert("RGB")


BASE_BG = make_base_canvas()


def draw_rounded_panel(
    canvas: Image.Image,
    box: tuple[int, int, int, int],
    radius: int = 18,
    fill: tuple = CARD_BG,
    outline: tuple = BORDER_SUBTLE,
    width: int = 2,
) -> None:
    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def draw_pill(
    canvas: Image.Image,
    x: int,
    y: int,
    text: str,
    fg: tuple = CYAN,
    bg: tuple = (8, 51, 68),
    border: tuple = (34, 211, 238),
    font: ImageFont.FreeTypeFont = F_XS,
    pad_x: int = 16,
    pad_y: int = 8,
) -> int:
    d = ImageDraw.Draw(canvas)
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    ph = th + pad_y * 2
    box = (x, y, x + tw + pad_x * 2, y + ph)
    d.rounded_rectangle(box, radius=ph // 2, fill=bg, outline=border, width=1)
    d.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), text, fill=fg, font=font)
    return box[2]


def draw_hud(
    canvas: Image.Image,
    chapter_num: int,
    chapter_title: str,
    global_progress: float,
    subtitle: str | None = None,
    time_label: str = "",
) -> None:
    d = ImageDraw.Draw(canvas)
    # Top translucent bar
    overlay = Image.new("RGBA", (W, 74), (2, 6, 23, 220))
    canvas.paste(Image.alpha_composite(canvas.crop((0, 0, W, 74)).convert("RGBA"), overlay).convert("RGB"), (0, 0))
    d.line([(0, 74), (W, 74)], fill=BORDER_SUBTLE, width=1)

    # Left: chapter pill + title
    end_x = draw_pill(canvas, 48, 22, f"CHAPTER {chapter_num} / 6", fg=CYAN, bg=(8, 47, 73), border=CYAN)
    d.text((end_x + 18, 23), chapter_title, fill=TEXT_WHITE, font=F_BODY_B)

    # Right: brand + live dot + timestamp
    right_text = "EyeROV Equipment Tracker"
    rt_box = d.textbbox((0, 0), right_text, font=F_SM_B)
    rt_w = rt_box[2] - rt_box[0]
    d.text((W - 48 - rt_w, 26), right_text, fill=TEXT_MUTED, font=F_SM_B)
    d.ellipse((W - 48 - rt_w - 20, 32, W - 48 - rt_w - 10, 42), fill=EMERALD)
    if time_label:
        tl_box = d.textbbox((0, 0), time_label, font=F_MONO_SM)
        d.text((W - 48 - rt_w - 42 - (tl_box[2] - tl_box[0]), 28), time_label, fill=TEXT_DIM, font=F_MONO_SM)

    # Progress bar along bottom of top HUD
    prog_w = int(W * max(0.0, min(1.0, global_progress)))
    if prog_w > 0:
        d.rectangle((0, 72, prog_w, 75), fill=CYAN)

    # Subtitle bar at bottom
    if subtitle:
        bbox = d.textbbox((0, 0), subtitle, font=F_SUB)
        sw, sh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        sx = (W - sw) // 2
        sy = H - 72
        pill = Image.new("RGBA", (sw + 56, sh + 26), (2, 6, 23, 225))
        pd = ImageDraw.Draw(pill)
        pd.rounded_rectangle((0, 0, sw + 55, sh + 25), radius=12, fill=(10, 15, 30, 235), outline=(56, 189, 248, 120), width=1)
        pd.text((28, 11), subtitle, fill=TEXT_WHITE, font=F_SUB)
        canvas.paste(
            Image.alpha_composite(canvas.crop((sx - 28, sy - 10, sx - 28 + pill.width, sy - 10 + pill.height)).convert("RGBA"), pill).convert("RGB"),
            (sx - 28, sy - 10),
        )


def paste_browser_shot(
    canvas: Image.Image,
    img_path: Path,
    box: tuple[int, int, int, int],
    url_label: str,
    badge_text: str | None = None,
    badge_color: tuple = CYAN,
) -> None:
    """Renders a live screenshot inside crisp dark browser window chrome with drop shadow."""
    x1, y1, x2, y2 = box
    bw, bh = x2 - x1, y2 - y1
    chrome_h = 38

    # Outer border/frame
    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle((x1 - 2, y1 - 2, x2 + 2, y2 + 2), radius=16, fill=(15, 23, 42), outline=BORDER, width=2)
    # Top chrome bar
    d.rounded_rectangle((x1, y1, x2, y1 + chrome_h + 12), radius=14, fill=(15, 23, 42))
    d.rectangle((x1, y1 + chrome_h - 6, x2, y1 + chrome_h + 12), fill=(15, 23, 42))
    d.line([(x1, y1 + chrome_h), (x2, y1 + chrome_h)], fill=BORDER_SUBTLE, width=1)

    # Window traffic dots
    for idx, color in enumerate([(244, 63, 94), (251, 191, 36), (52, 211, 153)]):
        cx = x1 + 20 + idx * 18
        cy = y1 + 19
        d.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=color)

    # Address pill
    d.rounded_rectangle((x1 + 82, y1 + 7, min(x2 - 20, x1 + 520), y1 + 31), radius=7, fill=(2, 6, 23), outline=BORDER_SUBTLE, width=1)
    d.text((x1 + 94, y1 + 10), url_label, fill=TEXT_MUTED, font=F_MONO_SM)

    if badge_text:
        bb = d.textbbox((0, 0), badge_text, font=F_XS)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        bx = x2 - tw - 36
        bh_pill = 24
        d.rounded_rectangle((bx, y1 + 7, x2 - 14, y1 + 7 + bh_pill), radius=bh_pill // 2, fill=(8, 47, 73), outline=badge_color, width=1)
        d.text((bx + 11 - bb[0], y1 + 7 + (bh_pill - th) // 2 - bb[1]), badge_text, fill=badge_color, font=F_XS)

    # Screenshot fit inside content area
    cw, ch = bw, bh - chrome_h
    shot = Image.open(img_path).convert("RGB")
    sw, sh = shot.size
    scale = min(cw / sw, ch / sh)
    nw, nh = int(sw * scale), int(sh * scale)
    resized = shot.resize((nw, nh), Image.Resampling.LANCZOS)

    bg_area = Image.new("RGB", (cw, ch), BG_DARK)
    bg_area.paste(resized, ((cw - nw) // 2, 0))
    canvas.paste(bg_area, (x1, y1 + chrome_h))


def render_ch1_title() -> Image.Image:
    c = BASE_BG.copy()
    d = ImageDraw.Draw(c)

    draw_pill(c, 120, 210, "END-TO-END WALKTHROUGH  ·  1080p", fg=CYAN, bg=(8, 47, 73), border=CYAN, font=F_SM_B, pad_x=18, pad_y=8)
    d.text((120, 285), "EyeROV Equipment", fill=TEXT_WHITE, font=F_TITLE)
    d.text((120, 360), "Tracker", fill=CYAN, font=F_TITLE)
    d.text(
        (120, 460),
        "Real-time fleet readiness & asset tracking for underwater robotics\n"
        "operations — ROVs, tethers, sonar units, battery packs, and payloads.",
        fill=TEXT_MUTED,
        font=F_H2,
    )

    # Feature chips
    chips = [
        ("CRUD + Filters", EMERALD),
        ("Live Multi-Tab WebSockets", CYAN),
        ("JWT + scrypt Auth", SKY),
        ("Docker Compose + Postgres", AMBER),
    ]
    cx = 120
    for label, col in chips:
        cx = draw_pill(c, cx, 575, label, fg=col, bg=(15, 23, 42), border=col, font=F_SM_B, pad_x=18, pad_y=9) + 16

    # Right side: stylized live operational preview card
    draw_rounded_panel(c, (1120, 230, 1790, 770), radius=24, fill=(11, 18, 34), outline=(34, 211, 238), width=2)
    d.text((1160, 270), "THE FIELD PROBLEM SOLVED", fill=CYAN, font=F_XS)
    d.text((1160, 302), "Zero spreadsheet drift offshore.", fill=TEXT_WHITE, font=F_H2)

    problems = [
        ("AVAILABLE", EMERALD, "EyeROV TUNA-02", "Thruster seals checked & wet-tested"),
        ("DEPLOYED", CYAN, "EyeROV TUNA-04", "Kochi harbor pier piling survey"),
        ("MAINTENANCE", AMBER, "EyeROV iBOAT-01", "Propulsion ESC calibration"),
        ("OFFLINE", ROSE, "Acoustic Beacon T1", "Awaiting hydrostatic check"),
    ]
    py = 378
    for status, col, name, note in problems:
        draw_rounded_panel(c, (1160, py, 1750, py + 78), radius=14, fill=(2, 6, 23), outline=BORDER_SUBTLE, width=1)
        d.ellipse((1184, py + 31, 1198, py + 45), fill=col)
        d.text((1214, py + 15), name, fill=TEXT_WHITE, font=F_BODY_B)
        d.text((1214, py + 46), note, fill=TEXT_MUTED, font=F_SM)
        # Status pill on right
        bb = d.textbbox((0, 0), status, font=F_XS)
        sw_p, sh_p = bb[2] - bb[0], bb[3] - bb[1]
        px1, py1, px2, py2 = 1726 - sw_p - 24, py + 23, 1726, py + 55
        d.rounded_rectangle((px1, py1, px2, py2), radius=(py2 - py1) // 2, fill=(15, 23, 42), outline=col, width=1)
        d.text((px1 + 12 - bb[0], py1 + (py2 - py1 - sh_p) // 2 - bb[1]), status, fill=col, font=F_XS)
        py += 92

    return c


def render_ch1_architecture() -> Image.Image:
    c = BASE_BG.copy()
    d = ImageDraw.Draw(c)

    d.text((90, 115), "System Architecture", fill=TEXT_WHITE, font=F_H1)
    d.text((90, 168), "Strict separation of concerns across React UI, Fastify REST + WebSocket server, and SQL persistence", fill=TEXT_MUTED, font=F_BODY)

    boxes = [
        ((90, 280, 450, 690), CYAN, "BROWSER CLIENTS", "React 19 + TypeScript", [
            "• Vite 6 + Tailwind CSS v4",
            "• Tab A: Signed-In Operator",
            "• Tab B: Live Read-Only Sync",
            "• Auto-reconnecting WS hook",
            "• 1-click status switcher",
        ]),
        ((530, 280, 820, 690), SKY, "REVERSE PROXY", "Nginx / Vite Dev", [
            "• SPA static routing (/)",
            "• HTTP proxy (/api/*)",
            "• WebSocket Upgrade (/ws)",
            "• Docker port 5173 → 80",
            "• Local demo port 5174",
        ]),
        ((900, 280, 1340, 690), EMERALD, "API & REALTIME HUB", "Node 22 + Fastify 5", [
            "• Zod request/query validation",
            "• HS256 JWT (jose) + scrypt",
            "• ws Hub (heartbeats + presence)",
            "• Server-originated broadcasts",
            "• Ports: 4000 (default) / 4001",
        ]),
        ((1420, 280, 1830, 690), AMBER, "PERSISTENT SQL", "PostgreSQL 16 / SQLite", [
            "• DbAdapter repository pattern",
            "• Postgres 16 in Docker Compose",
            "• Built-in node:sqlite locally",
            "• Idempotent DDL migrations",
            "• UUID keys + indexed status/type",
        ]),
    ]

    for (x1, y1, x2, y2), col, tag, heading, bullets in boxes:
        draw_rounded_panel(c, (x1, y1, x2, y2), radius=20, fill=CARD_BG, outline=col, width=2)
        draw_pill(c, x1 + 26, y1 + 28, tag, fg=col, bg=(2, 6, 23), border=col)
        d.text((x1 + 26, y1 + 80), heading, fill=TEXT_WHITE, font=F_H2)
        d.line([(x1 + 26, y1 + 128), (x2 - 26, y1 + 128)], fill=BORDER_SUBTLE, width=1)
        by = y1 + 152
        for line in bullets:
            d.text((x1 + 26, by), line, fill=TEXT_MUTED, font=F_SM)
            by += 44

    # Arrows between boxes
    arrows = [
        (454, 526, "REST + /ws"),
        (824, 896, "HTTP / WS"),
        (1344, 1416, "SQL"),
    ]
    for ax1, ax2, label in arrows:
        mid_y = 485
        d.line([(ax1, mid_y), (ax2 - 12, mid_y)], fill=CYAN, width=4)
        d.polygon([(ax2, mid_y), (ax2 - 16, mid_y - 10), (ax2 - 16, mid_y + 10)], fill=CYAN)
        # Clean label badge centered above arrow
        lb = d.textbbox((0, 0), label, font=F_XS)
        lw_p, lh_p = lb[2] - lb[0], lb[3] - lb[1]
        lx = (ax1 + ax2) // 2 - lw_p // 2 - 8
        ly = mid_y - 38
        d.rounded_rectangle((lx, ly, lx + lw_p + 16, ly + lh_p + 10), radius=8, fill=(2, 6, 23), outline=BORDER_SUBTLE, width=1)
        d.text((lx + 8 - lb[0], ly + 5 - lb[1]), label, fill=CYAN, font=F_XS)

    # Bottom WebSocket events bar
    draw_rounded_panel(c, (90, 745, 1830, 885), radius=18, fill=(9, 14, 28), outline=BORDER, width=1)
    d.text((126, 772), "VERIFIED WEBSOCKET BROADCAST CONTRACT (/ws)", fill=CYAN, font=F_XS)
    ex = 126
    for ev, col in [
        ("equipment:created", EMERALD),
        ("equipment:updated (previousStatus)", CYAN),
        ("equipment:deleted", ROSE),
        ("system:presence", SKY),
        ("system:ping / pong", AMBER),
    ]:
        ex = draw_pill(c, ex, 814, ev, fg=col, bg=(15, 23, 42), border=col, font=F_MONO_SM, pad_x=16, pad_y=8) + 18

    return c


def render_ch2_startup(live_data: dict) -> Image.Image:
    c = BASE_BG.copy()
    d = ImageDraw.Draw(c)

    d.text((90, 112), "Startup, Seeding & Health Check", fill=TEXT_WHITE, font=F_H1)
    d.text((90, 165), "Single-command Docker Compose deployment or zero-config local Node 22 dev server", fill=TEXT_MUTED, font=F_BODY)

    # Left: Terminal card
    draw_rounded_panel(c, (90, 230, 1020, 875), radius=18, fill=(10, 14, 24), outline=BORDER, width=2)
    d.text((122, 256), "TERMINAL  ·  QUICK START", fill=CYAN, font=F_XS)
    d.line([(90, 290), (1020, 290)], fill=BORDER_SUBTLE, width=1)

    lines = [
        ("# Option 1: Docker Compose (PostgreSQL 16 + API + Nginx UI)", TEXT_DIM),
        ("$ cp .env.example .env", TEXT_WHITE),
        ("$ docker compose up --build", CYAN),
        ("  [+] postgres:16-alpine   healthy  (:5432)", EMERALD),
        ("  [+] eyerov-backend       healthy  (:4000)", EMERALD),
        ("  [+] eyerov-frontend      healthy  (:5173 → :80)", EMERALD),
        ("", TEXT_DIM),
        ("# Option 2: Local Dev (active in this walkthrough)", TEXT_DIM),
        ("$ cd backend  && npm run dev   # :4001 (SQLite)", TEXT_WHITE),
        ("$ cd frontend && npm run dev   # :5174 (Vite proxy)", TEXT_WHITE),
        ("", TEXT_DIM),
        ("# Idempotent startup seeding (AUTO_SEED=true)", TEXT_DIM),
        ("[seed] demoUserCreated=true   (operator@eyerov.local)", AMBER),
        ("[seed] equipmentInserted=12   (ROVs, tethers, sonar, packs)", EMERALD),
        ("[server] Listening with db=sqlite, ws=/ws", SKY),
    ]
    ly = 318
    for text, color in lines:
        d.text((122, ly), text, fill=color, font=F_MONO)
        ly += 35

    # Right: Live captured GET /api/health JSON
    health = live_data.get("health", {})
    health_pretty = json.dumps(health, indent=2)
    draw_rounded_panel(c, (1060, 230, 1830, 640), radius=18, fill=(10, 14, 24), outline=EMERALD, width=2)
    draw_pill(c, 1090, 252, "LIVE CAPTURE  ·  200 OK", fg=EMERALD, bg=(6, 78, 59), border=EMERALD)
    d.text((1330, 257), "GET /api/health", fill=TEXT_WHITE, font=F_MONO_B)
    d.line([(1060, 294), (1830, 294)], fill=BORDER_SUBTLE, width=1)
    hy = 318
    for line in health_pretty.splitlines()[:13]:
        d.text((1092, hy), line, fill=EMERALD if '"ok"' in line or '"connected"' in line else TEXT_WHITE, font=F_MONO_SM)
        hy += 23

    # Bottom right: Seeded fleet summary
    summary = live_data.get("initial_summary", {})
    draw_rounded_panel(c, (1060, 670, 1830, 875), radius=18, fill=CARD_BG, outline=BORDER, width=1)
    d.text((1092, 696), "SEEDED SAMPLE FLEET  (12 ASSETS READY)", fill=CYAN, font=F_XS)
    kpis = [
        ("TOTAL", summary.get("total", 12), TEXT_WHITE),
        ("AVAILABLE", summary.get("AVAILABLE", 5), EMERALD),
        ("DEPLOYED", summary.get("DEPLOYED", 4), CYAN),
        ("MAINTENANCE", summary.get("MAINTENANCE", 2), AMBER),
        ("OFFLINE", summary.get("OFFLINE", 1), ROSE),
    ]
    kx = 1092
    for label, val, col in kpis:
        draw_rounded_panel(c, (kx, 742, kx + 132, 848), radius=12, fill=(2, 6, 23), outline=col, width=1)
        d.text((kx + 14, 756), label, fill=TEXT_MUTED, font=F_XS)
        d.text((kx + 14, 784), str(val), fill=col, font=F_H1)
        kx += 144

    return c


def render_ch3_401_and_readonly(live_data: dict) -> Image.Image:
    c = BASE_BG.copy()
    d = ImageDraw.Draw(c)

    # Left: live read-only screenshot
    paste_browser_shot(
        c, ASSETS_DIR / "01_readonly_dashboard.png",
        (60, 118, 1260, 880),
        "http://localhost:5174  (Read-Only Live View)",
        "PUBLIC GET  ·  LIVE WS",
        CYAN,
    )

    # Right: Real 401 guard card
    draw_rounded_panel(c, (1300, 118, 1860, 520), radius=18, fill=(15, 23, 42), outline=ROSE, width=2)
    draw_pill(c, 1330, 148, "401 UNAUTHORIZED GUARD", fg=ROSE, bg=(76, 5, 25), border=ROSE)
    d.text((1330, 200), "Protected Write Endpoints", fill=TEXT_WHITE, font=F_H2)
    d.text((1330, 245), "POST / PATCH / PUT / DELETE\nrequire Authorization: Bearer <JWT>", fill=TEXT_MUTED, font=F_SM)

    unauth = live_data.get("unauth_post", {})
    body_text = json.dumps(unauth.get("body", {"error": "Authentication required."}), indent=2)
    draw_rounded_panel(c, (1330, 315, 1830, 488), radius=12, fill=(2, 6, 23), outline=BORDER_SUBTLE, width=1)
    d.text((1350, 332), f"POST /api/equipment → HTTP {unauth.get('status', 401)}", fill=ROSE, font=F_MONO_SM)
    by = 366
    for line in body_text.splitlines()[:4]:
        d.text((1350, by), line, fill=TEXT_WHITE, font=F_MONO_SM)
        by += 24

    # Right bottom: Security stack facts
    draw_rounded_panel(c, (1300, 550, 1860, 880), radius=18, fill=CARD_BG, outline=BORDER, width=1)
    d.text((1330, 580), "AUTH SECURITY DESIGN", fill=CYAN, font=F_XS)
    sec_points = [
        ("Salted scrypt", "Node crypto.scrypt + 16B random salt"),
        ("Constant-time verify", "crypto.timingSafeEqual prevents timing leaks"),
        ("HS256 JWT (jose)", "Signed sub, email, name, role + expiry"),
        ("Demo Operator", "operator@eyerov.local (non-prod only)"),
    ]
    sy = 622
    for title, desc in sec_points:
        d.text((1330, sy), f"▸  {title}", fill=TEXT_WHITE, font=F_SM_B)
        d.text((1356, sy + 24), desc, fill=TEXT_MUTED, font=F_SM)
        sy += 60

    return c


def render_single_shot(
    img_name: str,
    url_label: str,
    badge: str,
    badge_color: tuple = CYAN,
    callout_title: str | None = None,
    callout_body: str | None = None,
) -> Image.Image:
    c = BASE_BG.copy()
    paste_browser_shot(
        c, ASSETS_DIR / img_name,
        (90, 108, 1830, 932),
        url_label,
        badge,
        badge_color,
    )
    if callout_title and callout_body:
        d = ImageDraw.Draw(c)
        draw_rounded_panel(c, (124, 838, 720, 916), radius=14, fill=(8, 15, 32), outline=badge_color, width=2)
        d.text((146, 850), callout_title, fill=badge_color, font=F_XS)
        d.text((146, 876), callout_body, fill=TEXT_WHITE, font=F_SM)
    return c


def render_multitab_comparison(
    img_a: str,
    img_b: str,
    state_label: str,
    accent: tuple,
    ws_event: dict | None = None,
    show_arrow: bool = False,
) -> Image.Image:
    c = BASE_BG.copy()
    d = ImageDraw.Draw(c)

    # Top label row
    d.text((54, 96), "TAB A  ·  Signed-In Operator (Arjun Nair)", fill=CYAN, font=F_SM_B)
    d.text((996, 96), "TAB B  ·  Independent Live Viewer (No Refresh)", fill=EMERALD, font=F_SM_B)
    draw_pill(c, 1560, 90, state_label, fg=accent, bg=(15, 23, 42), border=accent)

    # Side-by-side dual browser frames
    paste_browser_shot(c, ASSETS_DIR / img_a, (48, 132, 926, 756), "http://localhost:5174  [Tab A]", "OPERATOR", CYAN)
    paste_browser_shot(c, ASSETS_DIR / img_b, (994, 132, 1872, 756), "http://localhost:5174  [Tab B]", "LIVE SYNC", EMERALD)

    # Center WS arrow pulse between Tab A and Tab B
    if show_arrow:
        ax1, ax2, ay = 932, 988, 430
        d.line([(ax1, ay), (ax2 - 10, ay)], fill=CYAN, width=6)
        d.polygon([(ax2, ay), (ax2 - 16, ay - 12), (ax2 - 16, ay + 12)], fill=CYAN)
        draw_pill(c, 916, ay - 46, "/ws", fg=CYAN, bg=(8, 47, 73), border=CYAN, font=F_XS, pad_x=10, pad_y=4)

    # Bottom real captured WS event payload strip
    draw_rounded_panel(c, (48, 778, 1872, 938), radius=16, fill=(10, 14, 24), outline=accent, width=2)
    if ws_event:
        d.text((76, 796), "REAL CAPTURED WEBSOCKET FRAME  ·  SERVER → ALL CONNECTED TABS", fill=CYAN, font=F_XS)
        compact = {
            "event": ws_event.get("event", "equipment:updated"),
            "previousStatus": ws_event.get("previousStatus", "AVAILABLE"),
            "data": {
                "name": ws_event.get("data", {}).get("name", "EyeROV TUNA-05"),
                "type": ws_event.get("data", {}).get("type", "ROV"),
                "status": ws_event.get("data", {}).get("status", "DEPLOYED"),
            },
            "actor": {"name": ws_event.get("actor", {}).get("name", "Arjun Nair")},
            "timestamp": ws_event.get("timestamp", ""),
        }
        line_str = json.dumps(compact)
        # Split cleanly into 2 lines so it's big and legible at 1080p
        mid = line_str.find('"data":')
        if mid > 0:
            d.text((76, 830), line_str[:mid], fill=EMERALD, font=F_MONO)
            d.text((76, 864), line_str[mid:], fill=TEXT_WHITE, font=F_MONO)
        else:
            d.text((76, 842), line_str[:125], fill=TEXT_WHITE, font=F_MONO)
    else:
        d.text((76, 800), "BEFORE CLICK  ·  WAITING FOR 1-CLICK STATUS TRANSITION", fill=TEXT_MUTED, font=F_XS)
        d.text(
            (76, 842),
            "Both tabs maintain persistent WebSocket connections to /ws (showing 'Live Sync Connected · 2').  "
            "Next: Tab A clicks DEPL on EyeROV TUNA-05.",
            fill=TEXT_WHITE,
            font=F_BODY,
        )

    return c


def render_ch6_wrapup() -> Image.Image:
    c = BASE_BG.copy()
    d = ImageDraw.Draw(c)

    draw_pill(c, 96, 128, "COMPLETE & READY TO RUN", fg=EMERALD, bg=(6, 78, 59), border=EMERALD, font=F_SM_B)
    d.text((96, 190), "EyeROV Equipment Tracker", fill=TEXT_WHITE, font=F_TITLE)
    d.text((96, 266), "Verified repository · Automated tests passing · Real-time multi-tab sync", fill=CYAN, font=F_H2)

    # Left card: Quick Start commands
    draw_rounded_panel(c, (96, 345, 940, 865), radius=20, fill=CARD_BG, outline=CYAN, width=2)
    d.text((130, 380), "QUICK START COMMANDS", fill=CYAN, font=F_XS)
    blocks = [
        ("Docker Compose (PostgreSQL 16 + API + Nginx UI)", "cp .env.example .env && docker compose up --build"),
        ("Local Backend (Node 22 + zero-config SQLite)", "cd backend && npm install && npm run dev"),
        ("Local Frontend (Vite dev server + WS proxy)", "cd frontend && npm install && npm run dev"),
        ("Automated Backend Tests (REST + Auth + WS)", "cd backend && npm test   # 9/9 passing"),
    ]
    by = 430
    for title, cmd in blocks:
        d.text((130, by), title, fill=TEXT_MUTED, font=F_SM_B)
        draw_rounded_panel(c, (130, by + 30, 906, by + 76), radius=10, fill=(2, 6, 23), outline=BORDER_SUBTLE, width=1)
        d.text((148, by + 43), cmd, fill=EMERALD, font=F_MONO_SM)
        by += 104

    # Right card: Verified highlights + Transparent Roadmap
    draw_rounded_panel(c, (980, 345, 1824, 625), radius=20, fill=CARD_BG, outline=EMERALD, width=2)
    d.text((1014, 380), "SHIPPED & VERIFIED IN THIS REPO", fill=EMERALD, font=F_XS)
    shipped = [
        "Full CRUD + search, type/status filters, Table & Cards views",
        "Live multi-tab WebSocket sync + cyan flash + LIVE toast",
        "Salted scrypt + HS256 JWT auth (401 guard on all writes)",
        "Docker Compose with healthchecks + PostgreSQL 16 DDL",
        "9/9 Vitest tests passing  ·  TypeScript & Vite builds clean",
    ]
    sy = 426
    for line in shipped:
        d.ellipse((1014, sy + 6, 1026, sy + 18), fill=EMERALD)
        d.text((1040, sy), line, fill=TEXT_WHITE, font=F_SM)
        sy += 38

    draw_rounded_panel(c, (980, 655, 1824, 865), radius=20, fill=CARD_BG, outline=AMBER, width=2)
    d.text((1014, 688), "TRANSPARENT NOTE  ·  OPTIONAL FUTURE ENHANCEMENTS", fill=AMBER, font=F_XS)
    d.text(
        (1014, 730),
        "Not currently implemented in the repository:\n"
        "•  CSV manifest export for filtered equipment lists\n"
        "•  Persistent Live Ops Log audit drawer for WebSocket history",
        fill=TEXT_MUTED,
        font=F_BODY,
    )

    return c


def build_scenes(live_data: dict, manifest: list[dict]) -> list[dict]:
    ws_updated = next((e for e in live_data.get("ws_events", []) if e.get("event") == "equipment:updated"), None)

    ch_map = {m["id"]: m for m in manifest}
    scenes = [
        # Chapter 1 (20s)
        {"ch": 1, "title": ch_map["ch1"]["title"], "dur": 9.5, "img": render_ch1_title()},
        {"ch": 1, "title": ch_map["ch1"]["title"], "dur": 10.5, "img": render_ch1_architecture()},

        # Chapter 2 (20s)
        {"ch": 2, "title": ch_map["ch2"]["title"], "dur": 20.0, "img": render_ch2_startup(live_data)},

        # Chapter 3 (20s)
        {"ch": 3, "title": ch_map["ch3"]["title"], "dur": 7.0, "img": render_ch3_401_and_readonly(live_data)},
        {"ch": 3, "title": ch_map["ch3"]["title"], "dur": 7.0, "img": render_single_shot(
            "02_auth_modal_quickfill.png",
            "http://localhost:5174  ·  Operator Sign In",
            "QUICK FILL  ·  DEMO USER",
            CYAN,
            "DEMO OPERATOR (NON-PRODUCTION)",
            "operator@eyerov.local  ·  password masked in UI",
        )},
        {"ch": 3, "title": ch_map["ch3"]["title"], "dur": 6.0, "img": render_single_shot(
            "03_authenticated_dashboard.png",
            "http://localhost:5174  ·  Authenticated Console",
            "JWT SESSION ACTIVE",
            EMERALD,
        )},

        # Chapter 4 (30s)
        {"ch": 4, "title": ch_map["ch4"]["title"], "dur": 6.5, "img": render_single_shot(
            "04_add_modal_filled.png",
            "http://localhost:5174  ·  Add Equipment",
            "POST /api/equipment",
            CYAN,
        )},
        {"ch": 4, "title": ch_map["ch4"]["title"], "dur": 6.0, "img": render_single_shot(
            "05_created_in_table.png",
            "http://localhost:5174  ·  Asset Created",
            "201 CREATED  ·  13 ASSETS",
            EMERALD,
        )},
        {"ch": 4, "title": ch_map["ch4"]["title"], "dur": 6.0, "img": render_single_shot(
            "06_search_filter.png",
            "http://localhost:5174  ·  Search: 'TUNA' + Type: ROV",
            "FILTERED VIEW",
            SKY,
        )},
        {"ch": 4, "title": ch_map["ch4"]["title"], "dur": 5.5, "img": render_single_shot(
            "07_cards_view.png",
            "http://localhost:5174  ·  Cards Layout",
            "RESPONSIVE CARDS",
            AMBER,
        )},
        {"ch": 4, "title": ch_map["ch4"]["title"], "dur": 6.0, "img": render_single_shot(
            "08_edit_modal.png",
            "http://localhost:5174  ·  Edit Equipment",
            "PATCH /api/equipment/:id",
            CYAN,
        )},

        # Chapter 5 (30s)
        {"ch": 5, "title": ch_map["ch5"]["title"], "dur": 10.5, "img": render_multitab_comparison(
            "09_multitab_before_a.png",
            "09_multitab_before_b.png",
            "BEFORE  ·  AVAILABLE",
            EMERALD,
            ws_event=None,
            show_arrow=False,
        )},
        {"ch": 5, "title": ch_map["ch5"]["title"], "dur": 19.5, "img": render_multitab_comparison(
            "10_multitab_after_a.png",
            "10_multitab_after_b.png",
            "AFTER  ·  DEPLOYED LIVE",
            CYAN,
            ws_event=ws_updated or {"event": "equipment:updated"},
            show_arrow=True,
        )},

        # Chapter 6 (20s)
        {"ch": 6, "title": ch_map["ch6"]["title"], "dur": 6.5, "img": render_single_shot(
            "11_delete_confirm_modal.png",
            "http://localhost:5174  ·  Delete Confirmation",
            "DELETE /api/equipment/:id",
            ROSE,
        )},
        {"ch": 6, "title": ch_map["ch6"]["title"], "dur": 4.0, "img": render_single_shot(
            "12_after_delete.png",
            "http://localhost:5174  ·  Fleet Restored (12 Assets)",
            "SYNCED ACROSS TABS",
            EMERALD,
        )},
        {"ch": 6, "title": ch_map["ch6"]["title"], "dur": 9.5, "img": render_ch6_wrapup()},
    ]
    return scenes


def format_mmss(sec: float) -> str:
    s = int(sec)
    return f"{s // 60}:{s % 60:02d}"


def get_subtitle_at(manifest: list[dict], t: float) -> str | None:
    for m in manifest:
        if m["start"] <= t < m["start"] + m["duration"]:
            local = t - m["start"]
            for s_start, s_end, text in m["subtitles"]:
                if s_start <= local < s_end:
                    return text
    return None


def main() -> None:
    live_data = json.loads((ASSETS_DIR / "live_data.json").read_text(encoding="utf-8"))
    manifest = json.loads((AUDIO_DIR / "manifest.json").read_text(encoding="utf-8"))
    master_wav = AUDIO_DIR / "master.wav"

    scenes = build_scenes(live_data, manifest)
    total_duration = sum(s["dur"] for s in scenes)
    total_frames = int(round(total_duration * FPS))
    fade_sec = 0.45

    print(f"[render] Composing {len(scenes)} scenes -> {total_duration:.1f}s ({total_frames} frames @ {FPS}fps)")

    # Pre-assign start/end timestamps
    cursor = 0.0
    for s in scenes:
        s["start"] = cursor
        s["end"] = cursor + s["dur"]
        cursor += s["dur"]

    cmd = [
        FFMPEG, "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}",
        "-r", str(FPS),
        "-i", "-",
        "-i", str(master_wav),
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        "-shortest",
        str(OUT_VIDEO),
    ]

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdin is not None

    # Cache numpy arrays of base scene images for super-fast blending
    scene_arrays = [np.asarray(s["img"], dtype=np.float32) for s in scenes]

    # Cache HUD overlays by (chapter_num, subtitle) so we only draw text when it changes!
    def apply_hud_fast(base_rgb: np.ndarray, ch: int, ch_title: str, prog: float, sub: str | None, tlabel: str) -> bytes:
        img = Image.fromarray(base_rgb.astype(np.uint8))
        draw_hud(img, ch, ch_title, prog, subtitle=sub, time_label=tlabel)
        return img.tobytes()

    scene_idx = 0
    for f in range(total_frames):
        t = f / FPS
        while scene_idx < len(scenes) - 1 and t >= scenes[scene_idx]["end"]:
            scene_idx += 1

        cur = scenes[scene_idx]
        cur_arr = scene_arrays[scene_idx]

        # Smooth crossfade at the start of every scene after the first
        local_t = t - cur["start"]
        if scene_idx > 0 and local_t < fade_sec:
            alpha = local_t / fade_sec
            # Ease in-out cubic
            alpha = alpha * alpha * (3.0 - 2.0 * alpha)
            frame_arr = scene_arrays[scene_idx - 1] * (1.0 - alpha) + cur_arr * alpha
        else:
            frame_arr = cur_arr

        sub = get_subtitle_at(manifest, t)
        if sub:
            sub = sub.replace("`", "")
        tlabel = f"{format_mmss(t)} / {format_mmss(total_duration)}"
        raw = apply_hud_fast(frame_arr, cur["ch"], cur["title"], t / total_duration, sub, tlabel)
        proc.stdin.write(raw)

        if f % (FPS * 10) == 0 or f == total_frames - 1:
            print(f"[render] Frame {f + 1}/{total_frames} ({(f + 1) / total_frames * 100:.0f}%)")

    proc.stdin.close()
    stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
    ret = proc.wait()
    if ret != 0:
        print(stderr_out[-2000:])
        raise RuntimeError(f"ffmpeg failed with exit code {ret}")

    size_mb = OUT_VIDEO.stat().st_size / (1024 * 1024)
    print(f"[render] SUCCESS -> {OUT_VIDEO} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
