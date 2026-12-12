# HabitFlow

MERN habit tracker. Server: Express 5 + Mongoose 9, CommonJS (require). Client: React 19 + Vite + Tailwind v4 (ESM).
Goal: production-grade, forgiving, web-first, installable, offline-capable.

## Commands
- Server: `cd server && npm run dev | npm test | npm run lint`
- Client: `cd client && npm run dev | npm test | npm run lint | npm run build`
- E2E: `npm run e2e` from the repo root (Playwright, added in Phase 3)
- A task is not done only when lint, tests and build pass in every package you touched. If a script does not exist yet, create it as part of the task.

## Layout (keep the existing structure; do not reorganize unless asked)
- server/: server.js, controllers/, models/, plus the existing routes and middleware folders.
- New server code: server/domain/ (pure functions), server/schemas/ (Zod), server/jobs/ (scheduled work).
- server/domain/ is PURE: no database, no `new Date()` inside; take `now` and `timeZone` as arguments.
- client/src/: pages/, components/, context/, plus new features/, hooks/, lib/apiClient.js.
- docs/: audit, research brief, ARCHITECTURE.md, DECISIONS.md, BACKLOG.md, PROMPTS.md, tasks/.

## Domain rules (never break)
1. A day is a `YYYY-MM-DD` string in the USER's time zone (user.timezone). Never derive a day from the server clock.
2. Check-ins are idempotent: PUT/DELETE /habits/:id/completions/:dateKey. Never toggle.
3. Streaks are computed (server/domain/streak.js), never stored. Skipped days are neutral.
4. GET requests never write to the database.
5. Every route has a Zod schema. One error shape: { error: { code, message, details? } }.
6. Every user-owned query filters by the userId from the JWT, never from the body.

## Workflow
- One task = one branch (feat/T-xx-name) = one PR. Conventional commits. Commit after every green step.
- Touching more than 3 files: write a plan first and wait for approval.
- Domain and API work: write the failing test first.
- Ask before adding a dependency, and read its current docs first.
- Never read or print .env files. Update .env.example whenever you add a variable.
- Only use the dev database. Never run a migration against production; dry-run flag and a backup first.
- Keep terminal approval on and never use auto-run modes unless explicitly specified by the user (e.g., `/goal` or explicit autonomous permission).
  - When the user explicitly grants autonomous/selective permission: reading/searching files, `git status`/`diff`/`log`/`branch`, running existing `test`/`lint`/`build`/`dev` scripts and non-destructive project tools, and normal in-repo code edits are allowed without extra prompts.
  - Always require explicit user approval for: `git add`/`commit`/`push`, installing/uninstalling/updating dependencies, deleting files, destructive or irreversible commands, database migrations or destructive DB operations, modifying secrets/`.env`/sensitive configs, accessing or modifying files outside the project, and deployments/operations (unless explicitly pre-approved in that prompt).
- UI: keyboard accessible, targets >= 24px (44px for primary actions), respect prefers-reduced-motion, never use color alone to carry meaning.
- Out-of-scope ideas go in docs/BACKLOG.md, not into the diff.

## Plans and reports
- Every plan lists: files to change, tests first, risks, open questions, and what is explicitly out of scope.
- Before asking for approval, check the plan against the domain rules and the task's acceptance criteria.
- Every "done" report shows commands run, their output, and criteria-to-tests mapping.

## Gotchas (append here when you get something wrong twice)
- (empty)
