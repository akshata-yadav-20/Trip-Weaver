# TripWeaver India

**India, woven your way.** TripWeaver is a full-stack travel-planning application for Indian journeys: curated destination guides, honest multimodal route comparison, an AI-assisted itinerary editor with a deterministic fallback, group voting and expenses, live weather, packing lists, budgets and clearly labelled external booking links.

The project is deliberately explicit about data quality. Curated content, illustrative corridors and planning estimates are never dressed up as live inventory. Every important fact, price and schedule carries one of four visible labels:

| Label | Meaning |
| --- | --- |
| `LIVE_VERIFIED` | Fetched from a live public source (for example Open-Meteo or OSRM) at request time. Still not a guarantee. |
| `SCHEDULED` | Based on a published operator pattern or corridor, but not a live seat, fare or timetable query. |
| `ESTIMATED` | Calculated from editable assumptions or curated distances; useful for planning, not for payment. |
| `DEMO` | Demonstration content or a curated stay style. Not a live listing and not inventory. |

TripWeaver never takes payments and never books on a user's behalf. Booking buttons hand off to external partners.

---

## Stack

- **Frontend:** HTML5, CSS3 and vanilla ES-module JavaScript. No React, Vue, Svelte, Angular, TypeScript or Tailwind. Leaflet + OpenStreetMap, Chart.js, Lucide and Day.js are loaded from CDNs.
- **Backend:** JavaScript Cloudflare Workers with a custom zero-runtime-dependency router. Node-compatible for local development and tests.
- **Database/auth:** Supabase PostgreSQL, Supabase Auth and row-level security. A complete demo store runs without Supabase.
- **AI:** Google Gemini, called only from the Worker, with structured output validation and a rule-based planner fallback.
- **Maps/routing/weather:** Leaflet, OpenStreetMap tiles, OSRM (optional OpenRouteService), Open-Meteo, Wikipedia/Wikimedia Commons and Overpass.

---

## Quick start (demo mode)

Requirements: **Node.js 20+** (tested on Node 24).

```bash
npm run dev
```

Open <http://localhost:8787>. No install step is needed for the root project because the dev server uses only Node built-ins. No `.env` is required for demo mode.

The dev server serves the frontend and the API from the same origin, and persists demo data to `.data/demo-store.json`.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Traveller | `demo@tripweaver.in` | `Demo@1234` |
| Administrator | `admin@tripweaver.in` | `Admin@1234` |

Demo credentials work only in the local demo store. In Supabase mode, authentication is handled by Supabase Auth.

### Seeded demo data

- Itinerary **“Long weekend in Rishikesh”** (`aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`), with 3 days and 8 activities.
- Group **“Rishikesh rafting crew”** (`bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb`), invite code `WANDER7`, with votes and shared expenses.
- Packing list **“Rishikesh weekend kit”** with 8 items.
- Saved destinations, a saved stay, a price watch, journal entries, notifications and sample expenses.
- 37 curated destination guides, 76 cities, hotels, restaurants, dishes, festivals, experiences and safety guidance.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local frontend + API on port 8787. |
| `npm start` | Alias for the dev server. |
| `npm test` | Run 50 algorithm, backend and frontend utility tests. |
| `npm run test:api` | Start nothing; run the in-process API smoke suite (37 checks). |
| `npm run test:flows` | Run 18 extended API flow checks (sharing, ICS, export, preferences, notifications, alerts, groups). |
| `node scripts/smoke-test.mjs` | Same API smoke suite directly. |
| `node scripts/api-flows-smoke.mjs` | Same extended flow suite directly. |
| `node scripts/browser-smoke.mjs` | Native Chrome DevTools Protocol sweep: 32 routes and 29 interaction checks. |
| `npm run seed:sql` | Regenerate `database/schema.sql` from `scripts/generate-seed.mjs`. |
| `npm run build` | Build a static Pages bundle in `dist/`, injecting `TRIPWEAVER_API_BASE`. |
| `npm run backend:dev` | Run the Worker with Wrangler (`wrangler dev`). |
| `npm run backend:deploy` | Deploy the Worker with Wrangler. |
| `npm run fetch:images` | Refresh Wikimedia Commons image metadata used by the curated content. |

Current verified results (local demo mode):

```
npm test                         50 passed, 0 failed
node scripts/smoke-test.mjs      37 passed, 0 failed
npm run test:flows               18 passed, 0 failed
node scripts/browser-smoke.mjs   32/32 route checks, 29/29 interaction checks
```

The browser suite uses the installed Chrome binary. Set `CHROME_PATH` if Chrome is elsewhere, or `BASE_URL` to test another deployment.

---

## What is implemented

- **Home and discovery:** editorial home page, scenario search, curated collections, destination search modal and global search.
- **Explore:** filters for category, region, state, budget, vibe and sort, grid/map layouts and pagination.
- **Destination guides:** overview, experiences, attractions and hidden corners, food, stays, reviews with helpful votes, map, gallery lightbox, save, share and “plan here”.
- **Journey comparison:** rail, flight, bus, cab and self-drive options with door-to-door durations, transfer buffers, cost estimates, sorting, comparison drawer and map.
- **Multimodal and break-journey routing:** mixed-mode corridors, minimum connection buffers, overnight wait warnings and a stop-chain builder.
- **Road trips:** OSRM/optional ORS distance, fuel, toll, stay and time estimates with editable assumptions.
- **AI planner and editor:** structured Gemini output when configured, deterministic rule-based plan otherwise; drafts can be saved as editable itineraries.
- **Itineraries:** day-by-day editing, activity add/edit/move/delete, budget and expenses, packing tab, read-only sharing, public share page, ICS export and browser print.
- **Hotels:** curated stay styles with filters, sorting, saved stays and external partner handoff. No invented ratings, inventory or availability.
- **Food and festivals:** searchable curated notebooks with filters and clear provenance notes.
- **Weather:** Open-Meteo forecast with live label, charts and graceful error states.
- **Groups:** create, join by invite code, member list, destination/transport/stay/activity/date voting, expense splitting and settlement suggestions.
- **Assistant:** grounded chat that explains labels and points to tools; it refuses to invent live facts.
- **Packing:** templates, generation from trip context, checklists, progress and reset.
- **Dashboard and My Trips:** upcoming trips, spending chart, saved routes/stays, journal, bookings, price watch architecture and data export.
- **Trust and safety:** safety guidance, emergency resources, attribution, data notes and explicit “verify before you travel” copy.
- **Admin:** operational health/status page; no secrets exposed.

Modules that require external services use honest fallbacks and visible status labels. See [API_INTEGRATIONS.md](docs/API_INTEGRATIONS.md).

---

## Project structure

```
backend/
  src/
    app.js                 Worker app factory
    config/                environment and CORS configuration
    http/                  router, middleware, envelope helpers
    routes/                public, transport, auth, trips, groups, community, AI
    services/              domain logic
    algorithms/            route graph, scoring, transfers, geo
    integrations/          Supabase, Gemini, Open-Meteo, OSRM, Wikipedia, Overpass
    data/                  curated destinations, cities, content and images
    store/                 demo store and Supabase data adapter
  wrangler.toml
database/
  schema.sql               complete 38-table schema, RLS, triggers and seed data
frontend/
  index.html
  runtime-config.js        public API base, regenerated at build time
  _headers                 production security headers for Cloudflare Pages
  assets/css/styles.css    design system and responsive layouts
  assets/js/               router, store, API client and 30 page modules
docs/
  API_DOCUMENTATION.md
  DATABASE_DOCUMENTATION.md
  API_INTEGRATIONS.md
  DEPLOYMENT_GUIDE.md
  IMPLEMENTATION_REPORT.md
scripts/
  dev.mjs                  local static server + API
  smoke-test.mjs           API integration smoke suite
  browser-smoke.mjs        CDP route and interaction suite
  generate-seed.mjs        schema/seed generator
  build-frontend.mjs       Pages build with runtime API base
tests/                     50 Node tests
```

---

## Configuration

Copy `.env.example` to `.env` for optional local integrations.

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | HMAC secret for demo-mode session tokens. Use a long random value. |
| `SUPABASE_URL` | Supabase project URL. Enables Supabase mode with the anon key. |
| `SUPABASE_ANON_KEY` | Public Supabase key, used for Auth and RLS-scoped reads. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key. Used for invite lookup and shared public reads. Never expose it. |
| `GEMINI_API_KEY` | Server-only Gemini key. Without it, the deterministic planner is used. |
| `GEMINI_MODEL` | Defaults to `gemini-2.5-flash`. |
| `CORS_ORIGINS` | Extra allowed origins, comma separated. |
| `APP_ORIGIN` | Deployed frontend origin. |
| `ORS_API_KEY` / `OPENROUTESERVICE_API_KEY` | Optional OpenRouteService key for road routing. |
| `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` | Reserved for a future licensed flight integration; not used to fabricate live data. |
| `TRIPWEAVER_API_BASE` | Frontend build-time Worker URL including `/api`. |

**Security rule:** the service-role key and Gemini key are Worker secrets. They must never appear in frontend files, `runtime-config.js`, logs or git.

---

## Deployment status

**Not deployed.** There is no verified live Supabase project, Gemini key, Cloudflare account or public URL in this repository. Everything above was verified locally in demo mode.

The deployment procedure, environment variables, CORS setup, SQL steps and verification checklist are documented in [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md). Do not treat the deployment guide as evidence that a deployment exists.

---

## Documentation

- [API documentation](docs/API_DOCUMENTATION.md) — envelope, auth, endpoints, errors and examples.
- [Database documentation](docs/DATABASE_DOCUMENTATION.md) — 38 tables, relationships, RLS, triggers and seed data.
- [API integrations](docs/API_INTEGRATIONS.md) — Gemini, Open-Meteo, OSM/OSRM/ORS, Wikimedia, Overpass and booking partners.
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md) — Supabase, Workers, Pages, secrets and verification.
- [Implementation report](docs/IMPLEMENTATION_REPORT.md) — completed/partial scope, test evidence, limitations and next steps.

---

## Limitations (short version)

- No live seat, fare, hotel-room or activity inventory is licensed. Route and stay prices are planning estimates.
- Price alerts are a watchlist only (`MONITORING_UNAVAILABLE`); no price-drop monitoring exists.
- PDF export uses the browser print dialog.
- Supabase Storage uploads are not implemented; avatar and journal images accept validated `https` URLs.
- Live public APIs can rate-limit or fail; the UI shows an error and retry state rather than inventing data.
- The Supabase schema has been statically parsed but has not been executed against a live Supabase project in this environment.
- Gemini structured output is implemented and validated, but has not been tested with a real API key here.

See the implementation report for the full list.
