# Decisions

## 2026-12-07 — Replace `mongodb-memory-server` with `TEST_MONGO_URI` + CI `mongo:7` service (T-01)
- **Decision**: Use `TEST_MONGO_URI` (loaded from gitignored `server/.env.test` locally, never `server/.env`) and a `mongo:7` service container in GitHub Actions CI instead of `mongodb-memory-server`.
- **Why**: `mongodb-memory-server` attempts to download a ~778 MB Windows MongoDB binary on first run, which is slow/unreliable on Windows without Docker. Using a dedicated `habitflow_test` database via `TEST_MONGO_URI` locally and `mongo:7` in CI keeps real Mongoose/MongoDB behavior without large binary downloads.

