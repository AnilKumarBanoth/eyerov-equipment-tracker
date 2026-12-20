# EyeROV Equipment Tracker — End-to-End Walkthrough Narration Script

**Target Duration:** 2:20 (140 seconds)  
**Resolution:** 1920×1080 (1080p), 30 fps, H.264 (`yuv420p`) + AAC Voiceover  
**Output Video:** `demo/eyerov-walkthrough.mp4`  
**Subtitles:** `demo/eyerov-walkthrough.srt` (also burned into video cleanly)

---

## Verified Repository Facts (Audit Notes)

This walkthrough uses the **exact** verified implementation in this repository:

| Item | Requested Example | Verified Repo Value |
| --- | --- | --- |
| Backend framework | Node/Express | **Node.js 22 + TypeScript + Fastify 5** (`ws`, Zod, `jose` JWT, `crypto.scrypt`) |
| Default ports | Docker / `.env.example` | Backend `:4000`, Frontend `:5173` (Nginx `:80`), Postgres `:5432` |
| Active local demo ports | Live session override | Backend `:4001`, Frontend `:5174` (avoids local processes on `4000`/`5173`) |
| Seeded demo user | `pilot@eyerov.local` / `PilotOps!2026` | **`operator@eyerov.local`** (non-production demo account configured in `backend/src/config.ts` & `.env.example`; password omitted from video frames) |
| Operational statuses | `AVAILABLE`, `DEPLOYED`, `MAINTENANCE`, `OFFLINE` | Verified exact match |
| WebSocket events | `equipment:created`, `equipment:updated`, `equipment:deleted` | Verified exact match (plus `system:connected`, `system:presence`, `system:pong`) |
| Asset fields | Name, type, status, serial, specs | `name`, `type`, `status`, optional `serial_number`, optional `notes`, `created_at`, `updated_at` |
| CSV Export & Live Ops Log | Mentioned in Chapter 6/5 | **Not currently implemented** in the repo — accurately noted as optional roadmap enhancements; Chapter 5 shows the real row flash highlight, `LIVE` toast notification, and connected-tab counter, and Chapter 6 shows Card/Table view switching + Delete confirmation |

---

## Chapter-by-Chapter Voiceover & Visual Cue Sheet

### Chapter 1 — Intro & System Architecture (`0:00–0:20`, 20s)
**Visuals:** Mission-control title card followed by crisp vector architecture diagram connecting React 19 + TS + Tailwind CSS → Vite / Nginx Proxy → Fastify 5 + Zod + `ws` + `jose` JWT → PostgreSQL 16 (with zero-config SQLite local mode).

**Narration:**
> Welcome to EyeROV Equipment Tracker — a real-time fleet operations console for underwater robotics teams managing ROVs, tethers, sonar units, batteries, cameras, and payloads. Built with React and TypeScript on the frontend, a Fastify and WebSocket backend validated with Zod and JWT auth, and PostgreSQL for persistent storage, every update syncs live across open tabs.

---

### Chapter 2 — Startup & Health Check (`0:20–0:40`, 20s)
**Visuals:** Split terminal view showing `.env.example` / `docker compose up --build` (default ports `5173` / `4000` / `5432`), local dev startup, and the live JSON response from `GET /api/health` (`status: ok`, DB connected, latency ms, 12 seeded EyeROV items).

**Narration:**
> Getting started is one command with Docker Compose using dot-env example, or locally with Node twenty-two and zero-config SQLite. On boot, idempotent migrations and seeding populate twelve realistic EyeROV assets and the demo operator account. Calling GET slash api slash health confirms database connectivity, latency, and active WebSocket clients.

---

### Chapter 3 — Operator Authentication (`0:40–1:00`, 20s)
**Visuals:** Live Playwright capture of the dashboard in read-only mode, `401 Unauthorized` feedback banner/API badge, opening **Operator Sign In**, clicking **Quick Fill** for `operator@eyerov.local` (password masked), and landing in the authenticated header showing **Arjun Nair — OPERATOR**.

**Narration:**
> Anyone can monitor the live fleet in read-only mode, while every write endpoint requires a signed JWT and returns four-oh-one without one. Clicking any mutation prompts Operator Sign In. Using Quick Fill populates the non-production demo account, operator at eyerov dot local, with salted scrypt password verification, unlocking full fleet control.

---

### Chapter 4 — Creating, Filtering & Editing Equipment (`1:00–1:30`, 30s)
**Visuals:** Live Playwright capture:
1. Opening **Add Equipment** modal and adding `"EyeROV TUNA-05"` (`ROV`, `AVAILABLE`, serial `ER-TUNA-2026-005`, notes `"Depth rating 150m; 48V Li-Ion bay checked"`).
2. Searching `"TUNA"`, filtering by type (`ROV`) and status (`AVAILABLE`), toggling **Cards** view and back to **Table**.
3. Opening **Edit Equipment** and updating notes.

**Narration:**
> Let's add a new inspection vehicle: EyeROV TUNA zero five, type ROV, status AVAILABLE, complete with serial number and depth and battery notes. Instant search filters across names, types, serials, and notes alongside type and status dropdowns and a Table or Cards toggle. Editing opens the same validated modal and persists changes immediately.

---

### Chapter 5 — Live Multi-Tab WebSocket Sync (`1:30–2:00`, 30s)
**Visuals:** Side-by-side live dual-browser Playwright capture (**Tab A: Signed-In Operator** | **Tab B: Read-Only Live Viewer**). Both headers show `Live Sync Connected` with `2` connected clients. Clicking the 1-click **`DEPL`** button in Tab A instantly updates Tab B with the cyan flash highlight, updated `DEPLOYED` KPI counter, and bottom-right **`LIVE` toast notification** — zero page refresh. Overlay strip displays the exact `equipment:updated` WebSocket event payload.

**Narration:**
> Here is real-time sync across two independent browser tabs, both showing Live Sync Connected with two active clients. In Tab A, one click switches TUNA zero five from AVAILABLE to DEPLOYED. The Fastify hub broadcasts equipment updated over slash ws, and Tab B flashes cyan, updates its counters, and displays a live toast immediately — no refresh required.

---

### Chapter 6 — Deletion, Roadmap & Wrap-Up (`2:00–2:20`, 20s)
**Visuals:** Live Playwright capture deleting `"EyeROV TUNA-05"` via the **Delete Equipment** confirmation modal (cleanly restoring the 12-item fleet), followed by a crisp wrap-up card with Docker Compose and local dev commands, API/WS summary, and a transparent note that CSV manifest export and a persistent Live Ops Log are clean optional next enhancements.

**Narration:**
> Removing a test unit uses a confirmation modal and broadcasts equipment deleted to every tab. Note that CSV manifest export and a persistent Live Ops Log are not built in yet and make great next enhancements. Clone the repo, run docker compose up dash dash build or npm run dev, and track your subsea fleet live.
