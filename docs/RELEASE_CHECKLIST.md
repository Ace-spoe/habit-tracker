# HabitFlow v1.0.0 Release Checklist ($0 Free-Tier Stack)

Use this checklist to configure environment variables, back up MongoDB Atlas, set up free uptime monitoring, and ship `v1.0.0`.

---

## 1. Environment Variables (Names Only — Never Commit Values)

### Render (Backend API — `server/`)

Set these in the Render service **Environment** tab (sourced from `server/.env.example`):

- [ ] `MONGO_URI` — MongoDB Atlas connection string
- [ ] `PORT` — Server port (Render sets this automatically; keep default or `3000` locally)
- [ ] `CLIENT_URL` — Deployed Vercel frontend origin (e.g. `https://your-app.vercel.app`) for CORS & links
- [ ] `NODE_ENV` — Set to `production`
- [ ] `JWT_SECRET` — Strong random secret for signing JWT auth cookies
- [ ] `CLOUDINARY_CLOUD_NAME` — Cloudinary cloud name (optional avatar uploads)
- [ ] `CLOUDINARY_API_KEY` — Cloudinary API key
- [ ] `CLOUDINARY_API_SECRET` — Cloudinary API secret
- [ ] `BREVO_API_KEY` — Brevo transactional email API key (password reset emails)
- [ ] `EMAIL_FROM` — Sender address (e.g. `HabitFlow <noreply@yourdomain.com>`)
- [ ] `USE_CUSTOM_DNS` — `false` in production (only `true` if local DNS workarounds are needed)
- [ ] `VAPID_PUBLIC_KEY` — Web Push VAPID public key
- [ ] `VAPID_PRIVATE_KEY` — Web Push VAPID private key
- [ ] `VAPID_SUBJECT` — `mailto:` contact URI for VAPID
- [ ] `CRON_SECRET` — Random secret required in header for `POST /api/internal/reminders/run`
- [ ] `AI_ENABLED` — `false` (default) or `true` to enable optional Gemini AI features
- [ ] `GEMINI_API_KEY` — Gemini API key (only needed when `AI_ENABLED=true`)
- [ ] `AI_MODEL` — Model identifier (e.g. `gemini-3.5-flash-lite`)
- [ ] `AI_DAILY_USER_LIMIT` — Per-user daily AI request cap (e.g. `20`)

### Vercel (Frontend SPA — `client/`)

Set these in the Vercel project **Settings → Environment Variables** (sourced from `client/.env.example`):

- [ ] `VITE_API_URL` — Leave empty when using `client/vercel.json` `/api/:path*` same-origin rewrite proxy, or set to the API base URL if not proxying
- [ ] `VITE_VAPID_PUBLIC_KEY` — Must match `VAPID_PUBLIC_KEY` on Render if Web Push is enabled

> **Note:** Verify `client/vercel.json` rewrites `/api/:path*` to your Render API URL so `SameSite=Lax; Secure` HttpOnly auth cookies work reliably across browsers including Safari.

---

## 2. MongoDB Atlas Free-Tier (`M0`) Backup & Restore

Atlas `M0` free clusters do not include automated cloud snapshots. Run manual `mongodump` backups before major releases or migrations using [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/mongodump/):

### Create a compressed backup
```bash
mongodump --uri="$MONGO_URI" --archive=habitflow-backup-$(date +%Y-%m-%d).gz --gzip
```

### Dry-run / inspect or restore to a dev database
```bash
# Always test restores against a non-production database first
mongorestore --uri="$DEV_MONGO_URI" --archive=habitflow-backup-YYYY-MM-DD.gz --gzip --nsFrom="habitflow.*" --nsTo="habitflow_restore_test.*"
```

---

## 3. $0 Uptime Monitor & Render 750-Hour Caveat

HabitFlow exposes a lightweight health endpoint at `GET /healthz` (`Cache-Control: no-cache`), returning `200 OK` with `{ status: "ok", uptime, db }`.

### Free-Tier Monitor Setup (e.g., UptimeRobot or Better Stack Free Plan)
1. Create an HTTP(S) monitor targeting `https://<your-render-api-domain>/healthz`.
2. Expect HTTP `200` and JSON containing `"status":"ok"`.
3. **Render 750-Hour/Month Caveat (see `docs/DECISIONS.md`):**
   - Render's free tier spins down services after ~15 minutes of inactivity and wakes in ~30–60 seconds.
   - Free workspaces share **750 instance hours/month** across all free web services (~744 hours in a 31-day month).
   - A 5-minute keep-alive ping keeps the API awake continuously and consumes nearly the entire 750-hour monthly quota. **Only use a 5-minute interval if HabitFlow is the sole free web service in your Render workspace.** Otherwise, use a longer check interval (or rely on HabitFlow's built-in `SlowServerBanner` and skeleton-first loading during cold starts).

---

## 4. Tagging `v1.0.0`, GitHub Release & Post-Deploy Smoke Test

Once all local and CI quality gates pass and `main` is up to date:

1. **Tag and push `v1.0.0`** (after explicit approval):
   ```bash
   git checkout main
   git pull origin main
   git tag -a v1.0.0 -m "Release v1.0.0"
   git push origin v1.0.0
   ```
2. **Publish GitHub Release**:
   - Create a GitHub Release for tag `v1.0.0` using the contents of `CHANGELOG.md`.
3. **Run the production/preview smoke E2E test**:
   ```bash
   PLAYWRIGHT_BASE_URL=https://<your-vercel-domain> npx playwright test e2e/smoke.spec.js
   ```
   Verify all smoke checks pass (including `/privacy`, `/terms`, `/healthz`, and core login/check-in flow with 0 serious/critical axe violations).

---

## 5. Dependency & Security Notes

- **`server/` `mongoose@9.9.1` (`mongodb@7.5.0`) pin**: `mongoose@9.9.1` is pinned in `server/package.json` because `mongodb@7.9.1` (pulled by `mongoose@9.13.4`) fails Jest 30's VM-context handshake against `mongo:7` in CI (`Missing required sub-document 'driver' in the client metadata document`). All other high/critical server audit fixes (`body-parser@2.4.0`, `multer@2.5.0`, `proxy-addr@2.0.8`) and all `client/` audit fixes remain applied. Re-test `npm audit fix` once a newer `mongodb` driver resolves Jest VM compatibility.
