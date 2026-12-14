# TripWeaver India — Deployment Guide

This guide describes how to deploy TripWeaver to **Supabase + Cloudflare Workers + Cloudflare Pages + GitHub**.

> **Current status: not deployed, and no credentials are included.** No live Supabase project, Gemini key or Cloudflare account was available in the build environment. Everything below is a procedure, not evidence of a running deployment. Verify each step in your own accounts.

---

## 1. Prerequisites

| Requirement | Version / notes |
| --- | --- |
| Node.js | 20+ (tested on 24) |
| npm | Bundled with Node |
| Git | Any recent version |
| GitHub account | For source hosting |
| Cloudflare account | Free plan is sufficient for Workers and Pages |
| Supabase account | Free plan is sufficient for a small demo |
| Google AI Studio key | Optional; without it the deterministic planner is used |
| Wrangler | Installed in `backend/` as a dev dependency |

Optional:

- OpenRouteService key for live road routing (OSRM public service works without a key).
- A custom domain on Cloudflare.

---

## 2. Push the repository to GitHub

```bash
cd D:\opencode
git init
git add .
git commit -m "TripWeaver India: full-stack travel planner"
git branch -M main
git remote add origin https://github.com/<you>/tripweaver-india.git
git push -u origin main
```

Before committing, confirm secrets are excluded:

```bash
git status --short
git check-ignore -v .env .data/demo-store.json
```

`.gitignore` excludes `.env`, `.env.*` (except `.env.example`), `.data/`, `node_modules/`, `dist/` and Wrangler state. Never commit a real key, `.dev.vars` or `.wrangler/`.

---

## 3. Create and initialise Supabase

1. Create a project at <https://supabase.com/dashboard>.
2. Note the **Project URL**, **anon key** and **service-role key** from Settings → API.
3. Open **SQL Editor** and run the complete contents of `database/schema.sql`.
4. Check for errors. The script is idempotent and should finish with seed notices.
5. In **Authentication → Providers**, enable Email. Decide whether email confirmation is required.
6. In **Authentication → URL Configuration**, set the Site URL to your Pages URL (for example `https://tripweaver.pages.dev`) and add `http://localhost:8787` for local development.
7. Verify the Auth mirror trigger:

```sql
select id, email, full_name, role from public.users order by created_at desc limit 10;
```

8. Verify RLS is enabled:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

Every row should show `rowsecurity = true`.

### Seed data caution

The seed block creates profiles and demo rows with fixed UUIDs. If you want a clean production database, remove the seed block or delete the three demo users after applying the schema. See [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md) section 6.

### Service-role key

The Worker needs the service-role key only for invite-code lookup and public shared reads. Treat it as a root credential:

- Store it with `wrangler secret put SUPABASE_SERVICE_ROLE_KEY`.
- Never put it in Pages variables, `runtime-config.js`, source, screenshots or logs.
- Rotate it immediately if it is exposed.

---

## 4. Deploy the API to Cloudflare Workers

```bash
cd backend
npm install
npx wrangler login
```

### 4.1 Set the public origin

Edit `backend/wrangler.toml`:

```toml
[vars]
APP_ENV = "production"
APP_ORIGIN = "https://your-project.pages.dev"
```

`APP_ORIGIN` is the frontend origin allowed by CORS. You can also add comma-separated extra origins with the `CORS_ORIGINS` secret/variable. In production, `*.pages.dev` is accepted automatically; custom domains must be listed.

### 4.2 Set secrets

Run each command and paste the value when prompted:

```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put GEMINI_API_KEY        # optional
npx wrangler secret put OPENROUTESERVICE_API_KEY  # optional
npx wrangler secret put CORS_ORIGINS          # optional, comma separated
```

`SESSION_SECRET` is used only for demo-mode tokens, but set a strong value anyway. Generate one:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Without Supabase keys the Worker runs in demo mode. Demo data is per-isolate and **not durable or shared**; do not use demo mode for a public multi-user deployment.

### 4.3 Deploy

```bash
npm run deploy
```

Wrangler prints the Worker URL, for example:

```
https://tripweaver-api.<account>.workers.dev
```

The API base is that URL plus `/api`:

```
https://tripweaver-api.<account>.workers.dev/api
```

### 4.4 Smoke-check the Worker

```bash
curl https://tripweaver-api.<account>.workers.dev/api/health
```

Expected in Supabase mode:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "mode": "supabase",
    "environment": "production",
    "supabaseConfigured": true,
    "geminiConfigured": true,
    "weatherProvider": "Open-Meteo",
    "database": "Supabase",
    "version": "1.0.0"
  },
  "meta": { "requestId": "...", "durationMs": 12 }
}
```

Also check CORS from a browser origin and a preflight:

```bash
curl -i -X OPTIONS https://tripweaver-api.<account>.workers.dev/api/destinations \
  -H "Origin: https://your-project.pages.dev" \
  -H "Access-Control-Request-Method: GET"
```

You should see `204` and `Access-Control-Allow-Origin: https://your-project.pages.dev`.

---

## 5. Deploy the frontend to Cloudflare Pages

### 5.1 Build locally first

```bash
cd D:\opencode
npm run build
```

This copies `frontend/` to `dist/` and writes the API base into `dist/runtime-config.js`.

To point at the Worker:

PowerShell:

```powershell
$env:TRIPWEAVER_API_BASE="https://tripweaver-api.<account>.workers.dev/api"
npm run build
```

Bash:

```bash
TRIPWEAVER_API_BASE="https://tripweaver-api.<account>.workers.dev/api" npm run build
```

The build fails if a server-secret name appears in `dist/runtime-config.js` or `dist/index.html`.

### 5.2 Create the Pages project

In the Cloudflare dashboard:

1. **Workers & Pages → Create → Pages → Connect to Git**.
2. Select the repository.
3. Framework preset: **None**.
4. Build command: `npm run build`.
5. Build output directory: `dist`.
6. Root directory: repository root.
7. Environment variable:
   - `TRIPWEAVER_API_BASE` = `https://tripweaver-api.<account>.workers.dev/api`
   - `NODE_VERSION` = `20` (or `24`)
8. Deploy.

Cloudflare Pages automatically applies `dist/_headers`. Do not remove it: it provides CSP, `nosniff`, frame denial, referrer policy and permissions policy.

Hash routing (`/#/explore`) means deep links work on static hosting without SPA rewrite rules. A direct request to `/explore` is **not** a supported URL; use `/#/explore`.

### 5.3 Custom domain and CORS

If you attach `https://tripweaver.example.com`:

- Add the domain to the Pages project.
- Set `APP_ORIGIN` in `backend/wrangler.toml` to that domain (or add it to `CORS_ORIGINS`).
- Re-deploy the Worker.
- Update the Supabase Auth Site URL and redirect allow-list.

If the API moves to a custom domain, update `TRIPWEAVER_API_BASE` in Pages and add the API host to the CSP `connect-src` in `frontend/_headers` if it is not `*.workers.dev`.

---

## 6. Environment variable matrix

| Variable | Where | Secret? | Required | Purpose |
| --- | --- | --- | --- | --- |
| `APP_ENV` | Worker var | No | Production | `production` enables production origin rules. |
| `APP_ORIGIN` | Worker var | No | Production | Primary frontend origin for CORS. |
| `CORS_ORIGINS` | Worker secret/var | No | Optional | Extra comma-separated origins. |
| `SESSION_SECRET` | Worker secret | **Yes** | Production | Demo token HMAC; set a strong value. |
| `SUPABASE_URL` | Worker secret | No | Supabase mode | Project URL. |
| `SUPABASE_ANON_KEY` | Worker secret | No | Supabase mode | Public anon key used for Auth/PostgREST. |
| `SUPABASE_SERVICE_ROLE_KEY` | Worker secret | **Yes** | Supabase mode | Invite lookup and public shared reads only. |
| `GEMINI_API_KEY` | Worker secret | **Yes** | Optional | Enables Gemini; otherwise fallback planner. |
| `GEMINI_MODEL` | Worker var | No | Optional | Defaults to `gemini-2.5-flash`. |
| `OPENROUTESERVICE_API_KEY` / `ORS_API_KEY` | Worker secret | **Yes** | Optional | Preferred road routing. |
| `TRIPWEAVER_API_BASE` | Pages build env | No | Pages | Absolute Worker URL including `/api`. |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Pages env | No | Not used by default | Reserved for a future direct Supabase client. |
| `CONTACT_EMAIL` | Worker var | No | Optional | Public contact display. |
| `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` | Worker secret | **Yes** | Not implemented | Reserved for a future licensed flight integration. |

Local development uses `.env` (copy `.env.example`). The root dev server reads it with `--env-file-if-exists`. The Worker reads the same names through `env`.

---

## 7. Post-deploy verification

Run these checks in order. Do not mark the deployment complete until they pass.

### 7.1 API

- [ ] `GET /api/health` → `200`, `mode: "supabase"`, expected database and provider flags.
- [ ] `GET /api/destinations?limit=2` → `200` with items.
- [ ] `POST /api/auth/register` with a fresh email → user/session (or confirmation-required message).
- [ ] `GET /api/auth/me` with the returned token → user.
- [ ] `POST /api/routes/compare` for `delhi → rishikesh` → options with estimated/illustrative labels.
- [ ] `GET /api/weather?destinationId=jaipur` → `LIVE_VERIFIED` or a clean `WEATHER_UNAVAILABLE` error.
- [ ] `GET /api/ai/status` → `configured: true` when a Gemini key is set; otherwise false with fallback note.
- [ ] `GET /api/booking/partners` → partners with `isExternal: true`.
- [ ] Unknown endpoint → `404` JSON envelope, not an HTML error page.
- [ ] Send an unapproved `Origin` → `403 ORIGIN_NOT_ALLOWED`.
- [ ] Exceed a small bucket (for example auth) → `429` with `Retry-After`.

### 7.2 Database and RLS

- [ ] 38 public tables exist.
- [ ] All 38 have RLS enabled.
- [ ] A user can read only their own itinerary, saved rows, bookings, journal, alerts and packing lists.
- [ ] A group member can read group votes/expenses; a non-member cannot.
- [ ] Public share works signed-out, then fails after sharing is disabled.
- [ ] Auth trigger creates a `public.users` row on signup.
- [ ] Deleting an itinerary cascades days/activities.

### 7.3 Frontend

- [ ] Pages URL loads with no console errors.
- [ ] `/#/explore`, `/#/routes`, `/#/planner`, `/#/destination/rishikesh` work after a hard refresh.
- [ ] Register, login, logout and refresh preserve the session correctly.
- [ ] Planner falls back cleanly when Gemini is absent.
- [ ] Weather and maps load; failures show error states, not blank panels.
- [ ] A booking button opens an external partner in a new tab.
- [ ] Theme toggle, global search, mobile drawer and modals work.
- [ ] CSP does not block Leaflet markers, OSM tiles, Wikimedia images, fonts or CDN scripts.
- [ ] No service-role or Gemini key appears in the page source or network payloads.

Automated checks against the deployed URL:

```bash
BASE_URL=https://your-project.pages.dev node scripts/smoke-test.mjs
BASE_URL=https://your-project.pages.dev node scripts/browser-smoke.mjs
```

`smoke-test.mjs` targets the API base. Set `BASE_URL` to the API origin (the script appends `/api` paths) and ensure the deployed Worker is reachable. The browser suite targets the Pages URL.

### 7.4 Git hygiene

```bash
git ls-files | Select-String -Pattern '^\.env$|\.data/|node_modules|dist/'
```

This should return nothing. If a secret was ever committed, rotate it; deleting the file is not enough.

---

## 8. Operations

### Logs

```bash
cd backend
npx wrangler tail
```

Workers observability is enabled in `wrangler.toml`. The API logs request ID, method, path and stack for 5xx errors. It does not log passwords or tokens.

### Updating the API

```bash
cd backend
npm run deploy
```

### Updating the frontend

Push to the connected branch; Pages rebuilds. If the API URL changed, update `TRIPWEAVER_API_BASE` first.

### Rotating secrets

```bash
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put GEMINI_API_KEY
```

Rotate immediately if a key appears in a screenshot, log, issue or commit. Supabase service-role rotation invalidates the old key immediately.

### Database changes

There is no migration runner in this repository. For production:

1. Add a timestamped SQL migration (or adopt the Supabase CLI).
2. Test on a staging project.
3. Back up first.
4. Apply during a low-traffic window.
5. Re-check RLS and indexes.

### Backups

Use Supabase managed backups where available. For free-tier projects, schedule `pg_dump` exports to storage you control.

### Rollback

- **Pages:** redeploy a previous successful deployment from the Pages dashboard.
- **Worker:** `wrangler deployments list` then `wrangler rollback [deployment-id]`.
- **Database:** restore from backup. Schema changes should be backward-compatible for at least one release.

### Rate limiting and scale

Rate limits are in-memory per isolate. Under load, limits are approximate. For strict global limits, add a Durable Object or Cloudflare Rate Limiting binding. Demo mode is not multi-instance safe; use Supabase mode.

---

## 9. Free-tier notes

The architecture is designed to fit free tiers, but quotas change:

- **Workers:** free request/CPU limits apply. The API is lightweight; avoid large exports or heavy loops.
- **Pages:** static hosting and bandwidth limits apply.
- **Supabase:** free projects pause after inactivity and have database/storage/egress limits. Check current limits before launch.
- **Gemini:** free-tier rate limits may cause fallback behaviour. The app handles this gracefully but a public launch may need a paid quota.
- **OSRM public server:** not intended for production load. Use ORS or self-host.
- **Overpass:** public mirrors are capacity-limited; treat 503 as normal and keep the retry path.
- **Open-Meteo:** free for non-commercial use with attribution; check licence terms for commercial use.

No paid service is required to run the demo locally. Production use may require paid quotas or self-hosted routing.

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Browser shows `Failed to fetch` | `TRIPWEAVER_API_BASE` wrong, or CORS origin rejected | Check `dist/runtime-config.js`, Worker logs and `APP_ORIGIN`. |
| `403 ORIGIN_NOT_ALLOWED` | Frontend origin not allowed | Add the Pages/custom domain to `APP_ORIGIN` or `CORS_ORIGINS`; redeploy Worker. |
| `401 AUTH_REQUIRED` after login | Token not stored or Supabase session expired | Clear site data and sign in; check `/api/auth/me`. |
| API still in demo mode | Supabase URL/anon key missing in Worker env | Set both secrets and redeploy. |
| Auth works but data is empty | Schema not applied, or RLS blocks reads | Run `database/schema.sql`, check policies and `public.users`. |
| `new row violates row-level security` | Service using the wrong token/store | Verify mutations use the user's JWT; only invite/public-share paths may use service role. |
| Weather 503 | Open-Meteo unreachable or rate-limited | Retry; check Worker egress and provider status. |
| Maps blank | CSP blocking tiles/markers or no network | Check `frontend/_headers` and the browser console. |
| Planner returns rule-based output | No Gemini key or Gemini failure | Check `/api/ai/status` and Worker logs. This is expected without a key. |
| Pages build fails | `TRIPWEAVER_API_BASE` not absolute or Node version too old | Set an `https://.../api` URL and Node 20+. |
| `dist` contains a secret | A secret name was added to frontend source | Remove it, rotate the key, rebuild. The build guard should fail first. |

---

## 11. Deployment checklist (copyable)

```
[ ] GitHub repository pushed; no secrets tracked
[ ] Supabase project created
[ ] database/schema.sql applied without errors
[ ] Auth email provider configured
[ ] Site URL and redirect URLs set
[ ] 38 tables + RLS verified
[ ] Worker secrets set (Supabase, session, optional Gemini/ORS)
[ ] APP_ORIGIN / CORS_ORIGINS set to the Pages domain
[ ] Worker deployed; /api/health reports supabase mode
[ ] Pages project connected; build command npm run build; output dist
[ ] TRIPWEAVER_API_BASE injected at build time
[ ] _headers served and CSP verified
[ ] Register/login/logout tested
[ ] Weather, maps, planner, booking hand-off tested
[ ] RLS tested with two users
[ ] Public share tested signed-out
[ ] Automated API and browser suites run against the deployment
[ ] Backups and log access confirmed
```

Only after every box is checked should the deployment be described as live.
