# HabitFlow

A forgiving, offline-capable habit tracker built as an installable PWA on the MERN stack (React 19 + Vite + Express 5 + MongoDB).

> **Demo & Status:** Run locally in under 10 minutes with `npm run seed` (`demo@habitflow.local` / `DemoPassword123!`, 90 days of pre-populated history). Free-tier deployment targets Vercel (client + `/api` rewrites), Render (Express API), and MongoDB Atlas. *Mobile web verified in Chromium; iOS: untested.*

## Screenshots

| Desktop (Light) | Desktop (Dark) | Mobile (`375×812`) |
| --- | --- | --- |
| ![HabitFlow Desktop Light](docs/screenshots/dashboard-light.png) | ![HabitFlow Desktop Dark](docs/screenshots/dashboard-dark.png) | ![HabitFlow Mobile Light](docs/screenshots/mobile-light.png) |

---

## Three Reasons It's Different

1. **Forgiveness over streak guilt.** Rest and travel days can be marked `skipped` (neutral — they never break a streak), flexible schedules support `weekdays`, `timesPerWeek`, and `timesPerMonth`, and habits that slip for 3+ days surface a low-friction **"Restart smaller"** prompt using your 2-minute minimum version instead of shaming you.
2. **Offline-first & idempotent by design.** Check-ins use `PUT` and `DELETE` by `(habitId, dateKey)` — never toggles — backed by a TanStack Query cache persisted to IndexedDB and an offline mutation queue that safely replays when connectivity returns.
3. **Timezone-accurate from day one.** Every day is stored and evaluated as a `YYYY-MM-DD` `dateKey` in the user's IANA timezone (`@date-fns/tz`), never the server's UTC clock, with a strict 7-day backdating window.

---

## Features

- **Flexible Scheduling:** `daily`, specific `weekdays`, `timesPerWeek`, and `timesPerMonth` targets, plus optional 2-minute `minVersion` fallbacks and habit archiving.
- **Today-First Check-ins:** Optimistic one-tap `done` / `skip` / undo actions, per-day reflection notes, keyboard shortcuts, and a `Cmd/Ctrl + K` command palette (`cmdk`).
- **Analytics & Weekly Review:** 7 / 30 / 90-day completion rates, hand-built SVG/CSS activity heatmap, and Sunday weekly review summaries.
- **Retention & Comebacks:** Automatic at-risk detection and "restart smaller" recovery cards when a habit lapses.
- **Notifications & Calendar:** VAPID Web Push reminders with quiet hours and pause-all controls, plus a revocable SHA-256-hashed `.ics` calendar subscription feed.
- **Optional Free-Tier AI Assistant:** Natural-language commands, weekly review narratives, and 2-minute sizing suggestions powered by Gemini (`gemini-3.5-flash-lite`) with Zod-validated tool allowlists, daily per-user quotas, and prompt-injection fencing.
- **Privacy & Portability:** Full JSON/CSV account export (`GET /api/v1/me/export`) and one-click permanent account deletion (`DELETE /api/v1/me`).

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Client (Vercel / PWA)"]
    UI["React 19 + Vite + Tailwind v4<br/>Radix UI · cmdk · sonner"]
    TQ["TanStack Query v5<br/>+ IndexedDB (idb-keyval)"]
    SW["Workbox Service Worker<br/>(vite-plugin-pwa)"]
    UI <--> TQ
    UI --- SW
  end

  subgraph Proxy["Same-Origin Proxy"]
    VR["Vercel Rewrites<br/>/api/* -> API Origin"]
  end

  subgraph Server["API Server (Render / Express 5)"]
    API["Express 5 + Helmet + Pino<br/>HttpOnly SameSite=Lax JWT"]
    ZOD["Zod Schemas<br/>(body, query, params)"]
    DOM["Pure Domain Layer<br/>(streak, schedule, retention, ics)"]
    API --> ZOD --> DOM
  end

  subgraph Data["Data & External Services (Free Tier)"]
    MDB[("MongoDB Atlas<br/>Users · Habits · Completions")]
    PUSH["Web Push (VAPID)<br/>+ External Cron (/api/internal/reminders/run)"]
    GEM["Optional Gemini API<br/>(gemini-3.5-flash-lite, daily quota)"]
  end

  TQ -->|"HTTPS JSON"| VR --> API
  API <--> MDB
  API --> PUSH
  API -.->|"AI_ENABLED=true"| GEM
```

---

## Five Key Engineering Decisions

All Architecture Decision Records live in [docs/DECISIONS.md](docs/DECISIONS.md). Five foundational choices:

1. **Separate `Completion` collection (`D1`)** — One document per `(habitId, dateKey)` with a unique compound index enables per-day `status` (`done` | `skipped`), notes, fast range queries, and atomic upserts.
2. **User-timezone `dateKey` (`D2`)** — All check-ins and streak windows use `YYYY-MM-DD` strings in `user.timezone` (`@date-fns/tz`) validated within `[today - 7 days, today]`, eliminating midnight UTC drift.
3. **Pure computed streaks (`D3`)** — `currentStreak`, `bestStreak`, and retention flags are computed on read by pure functions in `server/domain/` (no `new Date()`, no DB access) rather than stored counters that drift.
4. **Idempotent `PUT`/`DELETE` check-ins (`D4`)** — Avoiding toggle endpoints makes network retries and offline IndexedDB mutation replay safe against duplicate or inverted state.
5. **Same-origin `/api` proxy + `SameSite=Lax` cookies (`D6`)** — Routing `/api/*` through Vercel rewrites keeps auth cookies first-party so Safari/ITP does not block sessions.

---

## Run Locally (Under 10 Minutes)

### Prerequisites
- Node.js `>= 22.0.0 < 26.0.0`
- A MongoDB connection string (local MongoDB or free MongoDB Atlas M0 cluster)

### 1. Clone & install dependencies

```bash
git clone <your-repo-url> habit-tracker
cd habit-tracker
npm install
cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Configure environment variables

Copy the example files (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

In `server/.env`, set at minimum:
- `MONGO_URI` — your development MongoDB URI
- `JWT_SECRET` — any random string (e.g. `openssl rand -hex 32`)
- `PORT=3000`
- `CLIENT_URL=http://localhost:5173`

Optional integrations (`CLOUDINARY_*`, `BREVO_API_KEY`, `VAPID_*`, `CRON_SECRET`, `AI_ENABLED=true` + `GEMINI_API_KEY`) can remain at their example defaults for local development.

### 3. Seed 90 days of demo data

```bash
cd server
npm run seed
```

This idempotently creates `demo@habitflow.local` (password: `DemoPassword123!`) with 6 varied habits (`daily`, `weekdays`, `timesPerWeek`, `timesPerMonth`, `minVersion`, and an archived habit) plus 90 days of realistic completion history. Pass `--email you@example.com` or set `DEMO_EMAIL` to target a different dev email. The script refuses to run when `NODE_ENV=production` unless `--force` is explicitly passed.

### 4. Start the API and client dev servers

In terminal 1:
```bash
cd server
npm run dev
```

In terminal 2:
```bash
cd client
npm run dev
```

Open `http://localhost:5173` and sign in with `demo@habitflow.local` / `DemoPassword123!`.

---

## Testing & Verification

| Check | Command | Notes |
| --- | --- | --- |
| Server API & domain tests | `cd server && npm test` | Uses `TEST_MONGO_URI` from `server/.env.test` (see `server/.env.test.example`) |
| Server lint | `cd server && npm run lint` | ESLint |
| Client unit/component tests | `cd client && npm test` | Vitest + Testing Library + MSW |
| Client lint & production build | `cd client && npm run lint && npm run build` | ESLint + Vite + Workbox PWA bundle |
| End-to-end & accessibility | `npm run e2e` | Playwright + `@axe-core/playwright` from repo root |

---

## Documentation & Roadmap

- **API Reference:** [docs/openapi.yaml](docs/openapi.yaml) (OpenAPI 3.1.0 covering `/healthz`, `/api/internal/reminders/run`, and all `/api/v1/*` endpoints)
- **Architecture Decision Records:** [docs/DECISIONS.md](docs/DECISIONS.md)
- **Backlog & Future Ideas:** [docs/BACKLOG.md](docs/BACKLOG.md)
- **License:** [LICENSE](LICENSE)
