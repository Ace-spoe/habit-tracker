# Changelog

All notable changes to **HabitFlow** are documented in this file.

## [1.0.0] - 2026-12-13

First production-ready release of HabitFlow — a forgiving, timezone-safe, offline-capable MERN habit tracker built on a $0 free-tier stack.

### Phase 1 — Foundation & Architecture
- **Timezone-safe date keys & pure domain engine (`server/domain/`):** Schedules, completion rules, and streaks are computed purely from `YYYY-MM-DD` date keys in the user's IANA `timezone` (`user.timezone`) rather than the server clock.
- **Idempotent check-in API (`/api/v1`):** `PUT /api/v1/habits/:id/completions/:dateKey` and `DELETE /api/v1/habits/:id/completions/:dateKey` replace toggle endpoints for safe retries and offline replay.
- **Validation & observability:** Zod schemas on every route, unified `{ error: { code, message, details? } }` error shape, `pino` structured logging with request IDs, and `GET /healthz`.
- **Same-site auth cookies:** `HttpOnly`, `SameSite=Lax` (and `Secure` in production) JWT cookies proxied through Vercel `/api/:path*` rewrites.

### Phase 2 — Core Habits, Forgiveness & Analytics
- **Flexible habit schedules:** Support for `daily`, `weekdays`, `timesPerWeek`, and `timesPerMonth` schedules, plus optional `minVersion` ("2-minute rule") targets.
- **Forgiveness-first streak engine:** Skipped days (`status: "skipped"`) are treated as neutral so planned rest or sick days never break streaks.
- **Today view, Habit Detail & Overview:** Fast daily check-ins, completion notes, 12-week SVG heatmaps, and 30-day completion rate analytics.
- **Organization & lifecycle:** Categories, search, sorting, archiving, guided onboarding, and full JSON/CSV data export (`GET /api/v1/me/export`) plus permanent account deletion (`DELETE /api/v1/me`).

### Phase 3 — PWA, Offline Sync & Web Push Reminders
- **Installable PWA:** Configured via `vite-plugin-pwa` (Workbox) with app-shell caching, update prompt, and install prompts (including iOS guide).
- **Offline-first reads & mutation replay:** TanStack Query cache persisted to IndexedDB with automatic replay of paused check-in mutations on reconnect/focus and sync status indicator.
- **Web Push reminders:** VAPID-based push subscriptions (`/api/v1/push/subscribe`) and `CRON_SECRET`-protected `POST /api/internal/reminders/run` endpoint for external 5-minute cron triggers.

### Phase 4 — Design System, Accessibility & Performance
- **Themeable design system:** Tailwind v4 semantic tokens supporting Light, Dark, and System themes (`ThemeToggle`) and accessible Radix UI dialogs.
- **WCAG 2.2 AA accessibility:** Keyboard-navigable controls, `>= 44px` primary touch targets, `aria-live="polite"` status announcements, `prefers-reduced-motion` support, and automated `@axe-core/playwright` E2E verification.
- **Performance & cold-start resilience:** Route-level code splitting, skeleton-first loading, `SlowServerBanner` for Render free-tier wakeups, and Lighthouse CI budget checks.

### Phase 5 — Retention, Weekly Review, Command Palette, ICS & Gemini AI
- **Comeback & Weekly Review:** Gentle comeback banner after missed days and a weekly review summary card.
- **Command Palette (`Cmd+K` / `Ctrl+K`):** Quick keyboard navigation and actions powered by `cmdk`.
- **Calendar feed:** Signed `.ics` subscription feed (`GET /api/v1/calendar/:token.ics`) for external calendar apps.
- **Optional Gemini AI layer (`AI_ENABLED`):** Feature-flagged weekly narrative, natural-language command parsing with mandatory confirmation cards, habit sizing suggestions, per-user daily rate limits, and prompt-injection defense.

### Phase 6 — Ship & Release Hardening
- **Public legal pages:** Accessible Privacy Policy (`/privacy`) and Terms of Service (`/terms`) detailing stored data, cookie usage, AI boundaries, and export/deletion controls.
- **Release & operations docs:** `docs/RELEASE_CHECKLIST.md` (Render/Vercel env checklist, Atlas `mongodump` backups, $0 uptime monitoring), OpenAPI spec, architecture docs, and demo seed script.
- **Security & smoke verification:** Dependency audit, git-history secret scan, and `e2e/smoke.spec.js` release smoke suite.
