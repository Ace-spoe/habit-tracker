# HabitFlow

HabitFlow is a web-first, installable habit tracker built on the MERN stack. It's meant to feel calm and usable day to day: you can skip rest days without breaking your streak, track habits on flexible schedules, and keep checking things off even if your connection drops.

## Screenshots

| Desktop (Light) | Desktop (Dark) | Mobile |
| --- | --- | --- |
| ![HabitFlow Desktop Light](docs/screenshots/dashboard-light.png) | ![HabitFlow Desktop Dark](docs/screenshots/dashboard-dark.png) | ![HabitFlow Mobile Light](docs/screenshots/mobile-light.png) |

*Note: mobile web has been tested in Chromium. iOS Safari hasn't been tested yet.*

## About the project

Most habit trackers break down in one of two ways: they either guilt you into quitting after one missed day, or they get messy with UTC midnight bugs and duplicate requests on spotty networks. HabitFlow handles those parts at the design level:

- **Timezone-safe days:** Every check-in uses a `YYYY-MM-DD` `dateKey` calculated in the user's IANA time zone (`@date-fns/tz`), never the server clock.
- **Today-only editing:** Check-ins (`PUT` / `DELETE /api/v1/habits/:id/completions/:dateKey`) are enforced to today only on both client and server (`maxDays = 0`), so past days stay read-only history.
- **Computed streaks:** Streaks and completion metrics are calculated on read by pure functions in `server/domain/` rather than stored as counters that drift out of sync.
- **Forgiving skips & comebacks:** `daily` and `weekdays` habits can be marked `skipped` (neutral — doesn't break a streak). Habits can also store a small `minVersion` fallback so lapsed habits can prompt you to restart smaller.
- **Idempotent & offline-capable:** Check-in endpoints use `PUT` and `DELETE` instead of toggles, paired with TanStack Query persisted to IndexedDB (`idb-keyval`) so queued changes replay safely when you're back online.

## What's inside

- **Today (`/dashboard`):** Daily checklist grouped into `Due Today` (paginated), collapsible `Completed Today`, and hidden-by-default `Not Scheduled Today`, with `List` / `Cards` view switching and a 7-day rolling strip.
- **Calendar (`/calendar`):** `Month`, `Week`, `Day`, and `Agenda` views with category filtering, jump-to-today navigation, and a paginated day inspector (read-only on past days, live check-ins on today).
- **My Habits (`/habits`):** Active and archived habit management, search, category filters, custom schedules (`daily`, `weekdays`, `timesPerWeek`, `timesPerMonth`), icons, and a 12-week streak board overlay per habit.
- **Insights (`/insights`):** Completion rates, current/longest streaks, weekly/monthly stats, and activity breakdowns (`/overview` redirects here).
- **Settings (`/settings`):** Light, dark, and system modes, 6 color palettes (`Obsidian Cobalt` default, `Monochrome Ink`, `Warm Sunlit`, `Teal & Coral`, `Forest & Sage`, `Midnight Berry`), time zone, push reminders, `.ics` calendar feed, and JSON/CSV data export.
- **Profile (`/profile`):** Avatar upload/removal, sign out, password change, time zone, reminder and calendar feed cards, data export, and account deletion.
- **Cross-app tools:** `Ctrl/Cmd + K` command palette (`cmdk`), notifications/activity popover, sync status chip, PWA install/update prompts, and an optional Gemini-powered AI Coach (`1` prompt + up to `2` follow-up turns) for natural-language commands, sizing suggestions, and weekly narratives.

## Tech stack

### Client (`client/`)
- **Core:** React 19, Vite 8, React Router 7, Tailwind CSS v4 (ESM)
- **State & offline:** TanStack Query v5, `@tanstack/react-query-persist-client`, `idb-keyval`, `vite-plugin-pwa` (Workbox)
- **UI & motion:** Radix UI (Dialog, Dropdown Menu, Popover, Select), `cmdk`, Framer Motion, FontAwesome (solid icons), `sonner`, `@fontsource/poppins`

### Server (`server/`)
- **Core:** Node.js (`>=22.0.0 <26.0.0`), Express 5 (CommonJS), MongoDB / Mongoose 9
- **Validation & dates:** Zod v4, `date-fns`, `@date-fns/tz`
- **Auth & security:** JWT in `HttpOnly` cookies, `bcryptjs`, `helmet`, `express-rate-limit`, `cors`, `cookie-parser`
- **Integrations & utilities:** Cloudinary + `multer` (profile avatars), `web-push` (VAPID reminders), `ical-generator` (`.ics` feed), `pino` / `pino-http` (logging), `@google/genai` (optional AI Coach, gated by `AI_ENABLED`)

### Testing & tooling
- **Server:** Jest, Supertest, ESLint
- **Client:** Vitest, Testing Library, MSW, ESLint
- **E2E & perf (root):** Playwright, `@axe-core/playwright`, Lighthouse CI

## Project layout

```text
habit-tracker/
├── client/src/
│   ├── components/   # AppShell, Nav, CommandPalette, notifications, PWA prompts, UI primitives
│   ├── context/      # AuthContext, ThemeContext (light/dark/system + 6 palettes)
│   ├── features/     # Domain-grouped UI (habits, calendar, reminders, retention, ai)
│   ├── hooks/        # Data & AI hooks
│   ├── lib/          # apiClient, dateKey helpers, queryClient, IndexedDB persister
│   └── pages/        # Home, Login, Register, Dashboard, Calendar, MyHabits, Insights, Settings, Profile, etc.
├── server/
│   ├── controllers/  # Route handlers (including v1/)
│   ├── domain/       # Pure functions: dates, schedule, streak, overview, retention, reminders, ics, weeklyReview
│   ├── jobs/         # Scheduled reminder job runner
│   ├── middleware/   # Auth, validation, error handling
│   ├── models/       # Mongoose schemas
│   ├── routes/       # Express routers (including v1/ and internal reminder endpoint)
│   ├── schemas/      # Zod request/tool schemas
│   ├── scripts/      # seed.js and migrate-completions.js
│   └── services/     # External integrations (AI, push, email, storage)
├── e2e/              # Playwright specs (incl. accessibility checks)
└── docs/             # ARCHITECTURE.md, DECISIONS.md, BACKLOG.md, openapi.yaml, RELEASE_CHECKLIST.md
```

## Running locally

### Requirements
- Node.js `>=22.0.0 <26.0.0`
- A MongoDB database (local MongoDB or a MongoDB Atlas cluster)

### 1. Install dependencies

Root, server, and client each have their own `package.json`:

```bash
git clone <your-repo-url> habit-tracker
cd habit-tracker
npm install
cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Set up environment variables

Copy the example files (keep `.env` files out of git):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Minimum required values in `server/.env`:
- `MONGO_URI` — your dev MongoDB connection string
- `JWT_SECRET` — a random secret string
- `PORT=3000`
- `CLIENT_URL=http://localhost:5173`

Optional variables in `server/.env.example`:
- `CLOUDINARY_*` for avatar uploads
- `BREVO_API_KEY` and `EMAIL_FROM` for password reset emails
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and `CRON_SECRET` for push reminders
- `AI_ENABLED=true`, `GEMINI_API_KEY`, `AI_MODEL` (`gemini-3.5-flash-lite`), and `AI_DAILY_USER_LIMIT` for the AI Coach
- `USE_CUSTOM_DNS` (defaults to `false`)

In `client/.env`:
- `VITE_API_URL=http://localhost:3000`
- `VITE_VAPID_PUBLIC_KEY=` (only needed if testing Web Push locally)

### 3. Seed sample data (optional)

```bash
cd server
npm run seed
```

Creates a demo account (`demo@habitflow.local` / `DemoPassword123!`) with sample habits and 90 days of history. You can override the email with `--email you@example.com` or `DEMO_EMAIL`. The script won't run with `NODE_ENV=production` unless you pass `--force`.

### 4. Start the dev servers

Terminal 1 (API on `http://localhost:3000`):
```bash
cd server
npm run dev
```

Terminal 2 (Client on `http://localhost:5173`):
```bash
cd client
npm run dev
```

## Scripts & testing

| Task | Command | Notes |
| --- | --- | --- |
| Server tests | `cd server && npm test` | Uses `TEST_MONGO_URI` from `server/.env.test` (see `server/.env.test.example`) |
| Server lint | `cd server && npm run lint` | ESLint |
| Seed demo data | `cd server && npm run seed` | Idempotent demo user + history |
| Completion migration | `cd server && npm run migrate:completions` | Dev migration script (`server/scripts/migrate-completions.js`) |
| Client tests | `cd client && npm test` | Vitest + Testing Library + MSW |
| Client lint | `cd client && npm run lint` | ESLint |
| Client build | `cd client && npm run build` | Production Vite build + Workbox service worker |
| Bundle analyzer | `cd client && npm run analyze` | `vite build --mode analyze` |
| E2E tests | `npm run e2e` | Playwright + axe accessibility checks (from repo root) |
| Lighthouse CI | `npm run lhci` | Runs `lhci autorun` (from repo root) |

## Docs

- [docs/openapi.yaml](docs/openapi.yaml) — OpenAPI 3.1.0 spec for `/healthz`, `/api/internal/reminders/run`, and `/api/v1/*`
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system overview
- [docs/DECISIONS.md](docs/DECISIONS.md) — architecture decision records
- [docs/BACKLOG.md](docs/BACKLOG.md) — planned improvements and ideas
- [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) — pre-release checklist

## License

[MIT](LICENSE)
