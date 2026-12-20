# EyeROV Equipment Tracker

A production-grade, real-time full-stack web application for tracking underwater robotics and marine field equipment (ROVs, tethers, sonar units, battery packs, cameras, payloads, and toolkits).

Built with **React + TypeScript + Vite + Tailwind CSS**, **Fastify + WebSockets (`ws`) + Zod**, and **PostgreSQL** (with an optional zero-config `node:sqlite` driver for local runs and isolated automated tests).

---

## Key Features

- **Full Equipment CRUD**: Create, list, filter, edit, and delete subsea assets (`name`, `type`, `status`, plus optional `serial_number`, `notes`, and `created_at` / `updated_at` timestamps).
- **Live Multi-Tab WebSocket Sync**: Every create, update (including 1-click status transitions), and delete broadcasts immediately to all open browser tabs—complete with animated row/card flash highlights, toast notifications, online tab presence counter, and graceful exponential-backoff reconnection.
- **1-Click Quick Status Switcher**: Switch assets directly between `AVAILABLE`, `DEPLOYED`, `MAINTENANCE`, and `OFFLINE` from either the Table or Card view with a single click.
- **Mission-Control Dashboard UI**: Dark slate marine console theme with clickable KPI summary counters, search bar, type filter (supporting custom categories), status filter, and Table/Card view toggle.
- **Authentication (Bonus 1)**: Email/password login and registration using Node's native salted `crypto.scrypt` hashing (`timingSafeEqual` verification) and HS256 JWT tokens via `jose`. Read access works immediately on load for smooth live monitoring; write endpoints (`POST`, `PATCH`, `PUT`, `DELETE`) require a valid JWT.
- **Docker Compose Setup (Bonus 2)**: Single-command deployment (`docker compose up --build`) running PostgreSQL 16, the Node/Fastify API + WebSocket server, and Nginx-served React frontend with healthchecks and persistent volumes.

---

## Architecture

```mermaid
flowchart LR
  subgraph Clients["Browser Tabs (React + Vite + Tailwind)"]
    TabA["Operator Tab A\n(Signed In)"]
    TabB["Viewer / Operator Tab B\n(Live Sync)"]
  end

  subgraph Edge["Nginx / Vite Proxy"]
    Proxy["HTTP /api + WS /ws"]
  end

  subgraph Backend["Fastify API Server (Node 22 + TS)"]
    REST["REST Routes\n/api/auth/* & /api/equipment/*"]
    Auth["JWT Guard (jose)\n+ scrypt Hashing"]
    Hub["WebSocket Hub (ws)\nHeartbeat & Broadcast"]
    Repo["DbAdapter Repository"]
  end

  subgraph DB["Persistent SQL Database"]
    PG[("PostgreSQL 16\n(Docker / Prod)")]
    SQLite[("SQLite (node:sqlite)\n(Local / Tests)")]
  end

  TabA -- "REST + JWT" --> Proxy
  TabB -- "REST GET" --> Proxy
  TabA <-->|"WebSocket /ws"| Proxy
  TabB <-->|"WebSocket /ws"| Proxy
  Proxy --> REST
  Proxy <--> Hub
  REST --> Auth
  REST --> Repo
  REST -->|"equipment:created\nupdated / deleted"| Hub
  Repo --> PG
  Repo -.->|"DB_CLIENT=sqlite"| SQLite
```

### Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Multi-stage Node 22 Alpine image (non-root user)
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── config.ts              # Zod-validated environment configuration
│   │   ├── types.ts               # Domain types, Zod schemas & WS event contracts
│   │   ├── app.ts                 # Reusable Fastify app builder
│   │   ├── server.ts              # Entrypoint: migrate, optional seed, listen, shutdown
│   │   ├── auth/
│   │   │   ├── password.ts        # Salted crypto.scrypt hashing & timingSafeEqual
│   │   │   └── jwt.ts             # HS256 JWT signing & verification via jose
│   │   ├── db/
│   │   │   ├── types.ts           # DbAdapter repository interface
│   │   │   ├── schema.sql         # Canonical PostgreSQL DDL
│   │   │   ├── postgres.ts        # pg Pool adapter with parameterized SQL
│   │   │   ├── sqlite.ts          # Built-in node:sqlite adapter for local/test use
│   │   │   ├── index.ts           # Adapter factory
│   │   │   └── seed.ts            # Idempotent demo user + 12 EyeROV items
│   │   ├── ws/
│   │   │   └── hub.ts             # WebSocket hub (presence, heartbeats, broadcasts)
│   │   └── routes/
│   │       ├── health.ts          # GET /api/health
│   │       ├── auth.ts            # POST /api/auth/login, register, GET /api/auth/me
│   │       └── equipment.ts       # Full CRUD + WS broadcast hooks
│   └── tests/
│       ├── api.test.ts            # REST, auth, validation & CRUD integration tests
│       └── ws.test.ts             # Multi-client WebSocket broadcast & ping tests
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build + Nginx 1.27 Alpine
│   ├── nginx.conf                 # SPA fallback + /api and /ws reverse proxy
│   ├── vite.config.ts             # Dev server proxy for /api and /ws
│   └── src/
│       ├── App.tsx                # Main mission-control workspace
│       ├── types.ts               # Frontend types & WS event union
│       ├── lib/
│       │   ├── api.ts             # Typed fetch wrapper + token & client ID handling
│       │   └── constants.ts       # Status palette, formatters & demo credentials
│       ├── hooks/
│       │   ├── useAuth.tsx        # Auth context with session rehydration
│       │   ├── useEquipment.ts    # State, mutations & WS event reconciliation
│       │   └── useWebSocket.ts    # Reconnecting WS hook with backoff & heartbeat
│       └── components/            # Header, StatusSummary, FilterBar, Table, Grid, Modals, Toasts
├── docker-compose.yml             # postgres + backend + frontend with healthchecks
├── .env.example                   # Documented environment variables
└── README.md
```

---

## Quick Start with Docker Compose (Recommended)

1. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
   *(Edit `JWT_SECRET` and `POSTGRES_PASSWORD` before deploying to any shared or production environment.)*

2. Build and start PostgreSQL, backend API/WebSockets, and frontend:
   ```bash
   docker compose up --build
   ```

3. Open **http://localhost:5173** in two browser tabs to test real-time multi-tab sync.
   - Frontend UI: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/health`
   - WebSocket endpoint: `ws://localhost:4000/ws` (also proxied through `ws://localhost:5173/ws`)

To stop and remove containers (keeping DB volume):
```bash
docker compose down
```
To wipe the database volume as well:
```bash
docker compose down -v
```

---

## Local Manual Setup (Without Docker)

### Prerequisites
- **Node.js 22+** (required for built-in `node:sqlite` zero-config mode; PostgreSQL also works on Node 20+)
- **npm 10+**
- Optional: A running PostgreSQL instance if you prefer `DB_CLIENT=postgres` locally

### 1. Start the Backend

```bash
cd backend
npm install
```

Option A — **Zero-config local SQLite** (default if `DATABASE_URL` is not set):
```bash
npm run dev
```

Option B — **Local PostgreSQL**:
```bash
# Set env vars (or create backend/.env from ../.env.example)
DB_CLIENT=postgres DATABASE_URL=postgresql://eyerov:password@localhost:5432/eyerov_tracker npm run dev
```

The backend automatically runs idempotent schema migrations and (when `AUTO_SEED=true`) seeds the demo operator account and 12 realistic EyeROV equipment items into an empty database.

To manually run the idempotent seed script anytime:
```bash
cd backend && npm run seed
```

### 2. Start the Frontend

In a second terminal:
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** (Vite proxies `/api` and `/ws` directly to `http://localhost:4000`).

---

## Demo Login Credentials (Non-Production Only)

> **Warning:** These credentials are sample defaults for local testing and demos only. Always change them and `JWT_SECRET` in production via environment variables.

- **Email:** `operator@eyerov.local`
- **Password:** `EyeROV@2026`

Inside the **Operator Sign In** modal, click **Quick Fill** to populate the demo account in one click. You can also register a brand-new operator account via the **Register** tab.

---

## Environment Variables (`.env.example`)

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `production` (Docker) / `development` | Runtime mode |
| `PORT` | `4000` | Backend HTTP + WebSocket port |
| `HOST` | `0.0.0.0` | Backend bind address |
| `FRONTEND_PORT` | `5173` | Host port mapped to Nginx frontend container |
| `CORS_ORIGIN` | `http://localhost:5173,...` | Comma-separated allowed CORS origins (`*` for open dev) |
| `DB_CLIENT` | `postgres` (Docker) / `sqlite` (local) | Database adapter (`postgres` or `sqlite`) |
| `DATABASE_URL` | `postgresql://...@postgres:5432/eyerov_tracker` | Required when `DB_CLIENT=postgres` |
| `SQLITE_PATH` | `./data/eyerov.db` | SQLite file path when `DB_CLIENT=sqlite` |
| `JWT_SECRET` | dev placeholder | HS256 signing secret (replace with 32+ random chars in prod!) |
| `JWT_EXPIRES_IN` | `24h` | JWT expiration window |
| `WS_REQUIRE_AUTH` | `false` | Set `true` to reject unauthenticated WebSocket upgrades (`4401`) |
| `AUTO_SEED` | `true` | Seed demo user & sample equipment when table is empty |
| `DEMO_USER_EMAIL` | `operator@eyerov.local` | Seeded demo account email |
| `DEMO_USER_PASSWORD` | `EyeROV@2026` | Seeded demo account password |
| `DEMO_USER_NAME` | `Arjun Nair` | Seeded demo account display name |
| `VITE_API_URL` | `""` (relative proxy) | Override backend API base URL for standalone builds |
| `VITE_WS_URL` | `""` (auto-derived) | Override WebSocket URL for standalone builds |

---

## REST API Contract

| Method | Endpoint | Auth | Description | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service, database latency, and WS client count check | `200`, `503` |
| `POST` | `/api/auth/login` | Public | Authenticate with `{ email, password }`, receive `{ token, user }` | `200`, `400`, `401` |
| `POST` | `/api/auth/register` | Public | Create operator account `{ name, email, password }` | `201`, `400`, `409` |
| `GET` | `/api/auth/me` | JWT | Fetch current authenticated operator profile | `200`, `401` |
| `GET` | `/api/equipment` | Public | List equipment + status summary. Supports `?search=&type=&status=` | `200`, `400` |
| `GET` | `/api/equipment/:id` | Public | Get single equipment record by UUID | `200`, `400`, `404` |
| `POST` | `/api/equipment` | JWT | Create item & broadcast `equipment:created` | `201`, `400`, `401` |
| `PATCH` | `/api/equipment/:id` | JWT | Partial update & broadcast `equipment:updated` | `200`, `400`, `401`, `404` |
| `PUT` | `/api/equipment/:id` | JWT | Full replace & broadcast `equipment:updated` | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/equipment/:id` | JWT | Delete item & broadcast `equipment:deleted` | `200`, `400`, `401`, `404` |

Protected endpoints expect `Authorization: Bearer <token>`.

### Example Equipment Object
```json
{
  "id": "5b9f4e2a-22c4-4d30-9f1a-0c8e7d6a5b4c",
  "name": "EyeROV TUNA-04",
  "type": "ROV",
  "status": "DEPLOYED",
  "serial_number": "ER-TUNA-2026-004",
  "notes": "Inspection-class ROV deployed for Kochi harbor pier piling survey.",
  "created_at": "2026-12-20T15:00:00.000Z",
  "updated_at": "2026-12-20T15:10:00.000Z"
}
```

---

## WebSocket Contract (`/ws`)

Connect to `ws://<host>/ws` (or optionally pass `?token=<jwt>`). Every mutation broadcasts JSON frames strictly from the server to all connected clients:

```json
{
  "event": "equipment:updated",
  "data": { "id": "...", "name": "EyeROV TUNA-04", "type": "ROV", "status": "DEPLOYED", "...": "..." },
  "previousStatus": "AVAILABLE",
  "actor": { "id": "...", "name": "Arjun Nair", "email": "operator@eyerov.local" },
  "originClientId": "tab-uuid",
  "timestamp": "2026-12-20T15:12:34.567Z"
}
```

Supported events:
- `equipment:created` — `data` is the created equipment object
- `equipment:updated` — `data` is the updated equipment object (includes `previousStatus`)
- `equipment:deleted` — `data` is `{ id, name, type, status }`
- `system:connected` — initial ack with `{ clientId, connectedClients, authenticated }`
- `system:presence` — live active tab count `{ connectedClients }`
- `system:ping` / `system:pong` — application-level heartbeat

Clients cannot spoof `equipment:*` events by sending messages over WebSocket; all broadcasts originate from validated, authenticated REST mutations.

---

## Testing & Verification

```bash
# Backend typecheck, build, and automated integration tests (REST + Auth + multi-client WS)
cd backend
npm run typecheck
npm run build
npm test

# Frontend typecheck and production Vite build
cd ../frontend
npm run typecheck
npm run build
```

---

## Troubleshooting & Trade-offs

- **Multi-tab sync demo:** Open two browser windows/tabs side-by-side at `http://localhost:5173`. Sign in on one tab (using **Quick Fill**) and click any 1-click status button (`AVAIL` / `DEPL` / `MAINT` / `OFF`). The second tab flashes cyan and pops a `LIVE` toast immediately—even if Tab B is read-only.
- **WebSocket shows `Reconnecting...`:** Confirm the backend is running on port `4000` and `/ws` is reachable. Both the Vite dev server and Nginx container proxy `/ws` with `Upgrade` headers automatically.
- **Node 22 `ExperimentalWarning: SQLite`:** Only printed when running the optional zero-config `DB_CLIENT=sqlite` mode locally. Docker Compose and production use PostgreSQL (`pg`), which emits no warning.
- **Horizontal scaling trade-off:** The in-memory `WebSocketHub` handles single-node deployments cleanly with minimal overhead. For multi-replica production deployments behind a load balancer, add a Redis Pub/Sub adapter so mutations broadcast across every API instance.
- **Security hardening notes:** For internet-facing deployments, replace `JWT_SECRET` and `POSTGRES_PASSWORD`, set `AUTO_SEED=false`, set `WS_REQUIRE_AUTH=true` if asset telemetry is confidential, place the stack behind HTTPS/WSS TLS termination, and add rate limiting on `/api/auth/*`.
