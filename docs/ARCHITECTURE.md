# Architecture decisions (lock these before coding)

## Data model
```text
Habit:      userId, name, category?, color?, schedule, minVersion?, reminder?, startDate, archivedAt?
schedule:   {type:'daily'} | {type:'weekdays', days:[1..7]} | {type:'timesPerWeek', target:1..7} | {type:'timesPerMonth', target:1..31}
Completion: userId, habitId, dateKey 'YYYY-MM-DD', status 'done'|'skipped', note?, createdAt
            unique index (habitId, dateKey); index (userId, dateKey)
User:       existing fields + timezone (IANA name, e.g. America/New_York)
```

## API (v1)
```text
POST   /api/v1/auth/register | login | logout       GET /api/v1/auth/me
GET    /api/v1/habits?search&category&archived&sort&page   (returns computed currentStreak, bestStreak, doneToday, periodProgress)
POST | PUT | DELETE   /api/v1/habits[/:id]
PUT    /api/v1/habits/:id/completions/:dateKey      body {status, note}   (idempotent)
DELETE /api/v1/habits/:id/completions/:dateKey
GET    /api/v1/habits/:id/completions?from&to
GET    /api/v1/stats/overview?range=30
POST | DELETE /api/v1/push/subscribe
POST   /api/internal/reminders/run                  (CRON_SECRET header)
GET    /api/v1/calendar/:token.ics
GET    /api/v1/me/export        DELETE /api/v1/me
```

## Decisions
| # | Decision | Reason |
| --- | --- | --- |
| D1 | Completions live in their own collection, one row per habit per day, unique on (habitId, dateKey) | Enables notes, skips, analytics and idempotent writes |
| D2 | dateKey is YYYY-MM-DD in the user’s time zone, sent by the client and validated by the server (today and the previous 7 days only) | Fixes the server-clock bug; blocks far-past or future backdating |
| D3 | Streaks come from a pure function and are never stored. Skip days are neutral. | No drift, easy to test |
| D4 | Check-in = PUT/DELETE by date, never a toggle | Safe to retry and to replay offline |
| D5 | /api/v1 prefix | Breaking changes are coming anyway; version now |
| D6 | Proxy /api through Vercel rewrites; cookie SameSite=Lax; Secure | Same-site cookies work on Safari; tighter CORS |
| D7 | Client data layer: TanStack Query plus one apiClient, cache persisted to IndexedDB | Optimistic updates, offline reads, mutation replay |
| D8 | PWA through vite-plugin-pwa (Workbox) | Manifest, app-shell cache, update prompt |
| D9 | Reminders: web-push + VAPID; an external cron calls a secret-protected endpoint every 5 minutes | Works even when the host sleeps |
| D10 | Radix primitives for dialogs and menus, sonner for toasts, cmdk for the palette, date-fns v4 with its time-zone add-on, hand-built SVG/CSS heatmap | Accessible by default, small bundle |
| D11 | Tests: Vitest + Supertest + mongodb-memory-server (API), Vitest + Testing Library + MSW (UI), Playwright + axe (E2E) | Real database behavior, little mocking |
| D12 | Zod on every route, one error shape, pino logs with request IDs, /healthz | Debuggable and safe |

Have the agent read each library’s current docs before using it. APIs and versions change.
