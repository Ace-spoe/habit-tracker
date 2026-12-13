# Decisions

## 2026-12-07 — Replace `mongodb-memory-server` with `TEST_MONGO_URI` + CI `mongo:7` service (T-01)
- **Decision**: Use `TEST_MONGO_URI` (loaded from gitignored `server/.env.test` locally, never `server/.env`) and a `mongo:7` service container in GitHub Actions CI instead of `mongodb-memory-server`.
- **Why**: `mongodb-memory-server` attempts to download a ~778 MB Windows MongoDB binary on first run, which is slow/unreliable on Windows without Docker. Using a dedicated `habitflow_test` database via `TEST_MONGO_URI` locally and `mongo:7` in CI keeps real Mongoose/MongoDB behavior without large binary downloads.


## 2026-12-13 — Render free-tier cold starts & 750-hour keep-alive trade-off (T-19, Section 11.7)
- **Decision**: Keep `/healthz` (`Cache-Control: no-cache`) lightweight for optional external uptime monitoring, and handle cold starts gracefully in the UI rather than mandating an aggressive keep-alive ping across all deployments.
- **Why**: Render's free tier spins down services after ~15 minutes of inactivity and takes ~30–60 seconds to wake. Free workspaces share 750 instance hours/month (~744 hours in a 31-day month), so a 5-minute keep-alive ping against `/healthz` is only viable if HabitFlow is the sole free service in the workspace; otherwise it exhausts the shared monthly quota. Combining skeleton-first loading + a calm slow-server banner with an optional `/healthz` monitor gives users a resilient experience without risking free-tier hour exhaustion.
