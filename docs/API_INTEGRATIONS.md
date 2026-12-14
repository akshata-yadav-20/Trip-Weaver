# TripWeaver India — API Integrations

This document records every external data source, how it is called, what is cached or validated, what happens when it fails, and what the UI may honestly claim.

## Principles

1. **No fabricated live data.** Live schedules, fares, room availability, seat inventory and prices are never invented.
2. **Every integration has a failure path.** Public APIs fail; the UI shows a retryable error or a clearly labelled deterministic fallback instead of silently inventing values.
3. **Secrets stay server-side.** Supabase service-role and Gemini keys exist only as Worker secrets.
4. **Attribution is visible.** Weather, maps, Wikipedia and nearby places carry provider and licence notes.
5. **Bookings are external.** TripWeaver builds a partner URL and hands off. No payment details are collected.

### Data status labels

| Label | Applied to | Meaning |
| --- | --- | --- |
| `LIVE_VERIFIED` | Open-Meteo weather/air quality, live OSRM/ORS geometry | Fetched during the request/session from the named provider. Forecasts and traffic still change. |
| `SCHEDULED` | Curated rail corridors | Reflecting a published operator pattern; not a live timetable or seat query. |
| `ESTIMATED` | Fares, durations, road-trip costs, transfer buffers | Calculated from curated data or editable assumptions. |
| `DEMO` | Curated stays, bus corridors, planner output, groups demo data | Illustrative; not a market feed. |
| `CURATED` | Destination guides, food, safety guidance | Editorially assembled and periodically reviewed. |
| `EXTERNAL` | Booking hand-off URLs | The partner owns the data, price and contract. |
| `MONITORING_UNAVAILABLE` | Price alerts | No licensed price feed; watchlist only. |

---

## 1. Google Gemini

| Item | Value |
| --- | --- |
| Purpose | Structured itinerary drafts and grounded assistant replies. |
| Called from | Worker only (`backend/src/integrations/gemini.js`). |
| Endpoint | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` |
| Default model | `gemini-2.5-flash` (`GEMINI_MODEL` override) |
| Auth | `GEMINI_API_KEY` Worker secret |
| Request | System instruction + prompt + `generationConfig` with JSON mime type, `responseSchema`, temperature and max output tokens |
| Timeout | 22 seconds (`AbortController`) |
| Planner schema | `title`, `summary`, `destinationId`, `tags`, `days[]` (activities with slot/time/title/description/category/duration/cost), `budgetBreakdown`, `packingHighlights`, `tips`, `warnings` |
| Assistant schema | `reply`, `suggestions[]`, `safetyNote` |
| Validation | JSON parse, schema-shape normalization, destination allow-list, numeric clamping, string length limits, day/activity count limits |
| Fallback | Deterministic rule-based planner generated first; returned with `source: "RULE_BASED"` if Gemini is absent, slow, rate-limited, invalid or rejected |
| UI label | `RULE_BASED` or `GEMINI`, both `dataStatus: DEMO` for plan content |

### Failure handling

| Condition | Behaviour |
| --- | --- |
| No `GEMINI_API_KEY` | Rule-based plan. `/api/ai/status` reports `configured: false`. |
| HTTP 429 | Use fallback; assistant returns a grounded rule-based reply. |
| HTTP 4xx (bad request / blocked) | Use fallback; error is logged server-side. |
| Timeout/network error | Use fallback. |
| Invalid JSON or missing required fields | Use fallback. |
| Empty candidate | Use fallback. |

The AI layer never queries live prices or availability and is instructed to say so when asked. AI output is a **draft**, not a booking.

### Testing without a key

`npm test` and the browser suite run in demo mode. They verify the deterministic fallback and the UI's ability to save a generated plan. A real Gemini key has not been exercised in this environment; the integration is implemented but unverified against the live API.

### Cost and quota

Gemini free-tier quotas change. The Worker applies a 15 requests/minute AI rate limit per IP and caps input/output sizes, but it does **not** guarantee free-tier availability. Check the current Google AI Studio quota for `gemini-2.5-flash` before exposing the app publicly.

---

## 2. Open-Meteo

| Item | Value |
| --- | --- |
| Purpose | Live weather forecast, hourly/daily conditions and air quality. |
| Endpoints | `https://api.open-meteo.com/v1/forecast`, `https://air-quality-api.open-meteo.com/v1/air-quality` |
| Auth | None |
| Cache | In-memory: fresh for 15 minutes, then a last-known-good copy is retained for up to 2 hours. Keyed by rounded coordinates and days. |
| Timeout | 5 seconds per attempt, two attempts with a 250 ms pause. |
| Defaults | 7 days, timezone `Asia/Kolkata`. `days` is clamped to 1–16. |
| Output | Current conditions, daily array (max/min, precipitation, probability, sunrise/sunset, UV, wind), hourly temperature/precipitation, WMO label/icon, attribution. |
| Label | `LIVE_VERIFIED` on a fresh fetch; `ESTIMATED` with `stale: true` when serving a last-known-good forecast. |
| Disclosure | “Live forecast from Open-Meteo. Forecast confidence drops beyond 7 days.” |

### Failure handling

- Invalid or out-of-range coordinates → `400 VALIDATION_ERROR`.
- Network errors, 429 and 5xx responses are retried once. Other 4xx responses are not retried.
- If both attempts fail and a forecast was cached within the last 2 hours, the cached values are returned with `stale: true`, `dataStatus: "ESTIMATED"` and a note giving the age. The UI relabels this as `ESTIMATED · cached`.
- With no usable cache, the API returns `503 WEATHER_UNAVAILABLE` with a user-safe message. The weather page shows a retry button and never invents a forecast.
- Destination safety advisories derived from weather are computed only when a fresh or cached forecast succeeds. Otherwise the response says live weather could not be fetched and shows general guidance.

Attribution: “Weather data by Open-Meteo.com” (CC BY 4.0). The `/api/attribution` endpoint repeats this.

---

## 3. OpenStreetMap, Leaflet and routing

### Map rendering

| Item | Value |
| --- | --- |
| Library | Leaflet 1.9.4 from `unpkg.com` |
| Tiles | OpenStreetMap standard tile server (`https://*.tile.openstreetmap.org`) |
| Attribution | “© OpenStreetMap contributors” rendered on every map |
| Marker icons | Leaflet default images from `unpkg.com`; the production CSP allows `https://unpkg.com` in `img-src` |
| Fallback | If a map fails to initialise, the page renders a text fallback with the same route/destination information |

The app uses straight-line overview geometry for break-journey chains because the API does not return per-leg road geometry for every option. It does not pretend these lines are the actual roads.

### OSRM (default road routing)

| Item | Value |
| --- | --- |
| Endpoint | `https://router.project-osrm.org/route/v1/driving/{lng},{lat};{lng},{lat}` |
| Auth | None |
| Use | Road-trip distance, duration and geometry. |
| Label | `LIVE_VERIFIED` when a route is returned, `ESTIMATED` on fallback |
| Limits | Public demo server; not for production-scale traffic. |

### OpenRouteService (optional)

| Item | Value |
| --- | --- |
| Endpoint | `https://api.openrouteservice.org/v2/directions/driving-car/geojson` |
| Auth | `ORS_API_KEY` or `OPENROUTESERVICE_API_KEY` Worker secret |
| Use | Preferred when configured; returns live road geometry and duration. |
| Label | Same as OSRM. |

### Failure handling

OSRM and ORS failures return a fallback straight-line estimate with `fallback: true`, a reason (`request timed out`, `network error`, `OSRM HTTP 503`, etc.) and `dataStatus: ESTIMATED`. The road-trip UI shows the reason and labels costs as estimates. Fuel, toll, parking and stay assumptions are editable and never fetched live.

**Do not increase public OSRM usage without permission.** For production, configure ORS or a self-hosted OSRM instance and cache results.

---

## 4. Wikipedia, Wikidata and Wikimedia Commons

### Runtime (Worker)

| Integration | Endpoint | Use | Failure |
| --- | --- | --- | --- |
| Wikipedia summary | `https://{lang}.wikipedia.org/api/rest_v1/page/summary/{title}` | Destination context, assistant grounding. | `502 WIKIPEDIA_UNAVAILABLE` |
| Wikipedia search | `https://{lang}.wikipedia.org/w/api.php?action=query&list=search...` | Related reading and assistant links. | `502 WIKIPEDIA_UNAVAILABLE` |

Runtime responses include the source URL, `CC BY-SA` licence and a trimmed summary. Wikipedia content is not treated as live travel inventory.

### Build-time imagery (`npm run fetch:images`)

`scripts/fetch-images.mjs` queries the Wikimedia Commons API and Wikipedia REST API to write `backend/src/data/images.js`:

- Lead and gallery images per destination.
- Per-image `author`, `license`, `sourceUrl` and `origin: Wikimedia Commons`.
- Deterministic SVG placeholder fallback when no suitable image exists.
- A descriptive User-Agent and 80 ms pacing between requests.
- Written file is committed so the app does not call Wikipedia at runtime for images.

Attribution is rendered on destination pages (photographer, licence, source link) and repeated in `/api/attribution`. Licences vary per image; check the linked file page before reuse.

Wikidata is used indirectly through Wikipedia/Wikimedia metadata. No live Wikidata query is required at runtime.

---

## 5. Overpass API (nearby places)

| Item | Value |
| --- | --- |
| Purpose | Nearby attractions, museums, restaurants and cafés from OpenStreetMap. |
| Mirrors | `overpass-api.de`, `overpass.kumi.systems`, `overpass.private.coffee` (tried in order) |
| Query | Bounding radius around lat/lng, grouped by amenity/tourism tags, `out center tags`, capped result count |
| Timeout | 20 seconds per mirror |
| Rate limit | 30 requests/minute per IP (`places` bucket) |
| Label | OpenStreetMap data is live, but existence/opening hours are not verified. |
| Failure | All mirrors fail → `503 OVERPASS_UNAVAILABLE` with a retry message. |

The public Overpass service is often capacity-limited. The UI must show the error and retry state; it must not substitute fabricated nearby places. OpenStreetMap data is © OpenStreetMap contributors, ODbL.

---

## 6. Booking partners (external hand-off)

TripWeaver does **not** call partner booking APIs. It validates a partner ID, builds a deep link, logs the redirect, and opens the partner site. Prices, availability and cancellation terms belong to the partner.

### Partners

| ID | Partner | Category | Prefill |
| --- | --- | --- | --- |
| `irctc` | IRCTC | train | No |
| `makemytrip-flights` | MakeMyTrip Flights | flight | No |
| `easemytrip` | EaseMyTrip | flight | No |
| `redbus` | redBus | bus | No |
| `abhibus` | AbhiBus | bus | No |
| `ola` | Ola | cab | No |
| `uber` | Uber | cab | No |
| `booking` | Booking.com | hotel | Yes: destination, check-in/out, adults, children, rooms |
| `goibibo` | Goibibo | hotel | No |
| `airbnb` | Airbnb | hotel | Yes: destination, check-in/out, adults |
| `viator` | Viator | activity | Yes: destination |
| `getyourguide` | GetYourGuide | activity | Yes: destination |
| `google-maps` | Google Maps Directions | maps | Yes: origin, destination |

### URL construction

- Only parameters listed in a partner's `supportedParams` are substituted into its template.
- Unknown placeholders are removed.
- Only `http`/`https` protocols are accepted.
- The Google Maps partner has an additional host allow-list check.
- Check-out must be after check-in.
- Values are control-character stripped and length-limited.

### Return shape

```json
{
  "url": "https://www.booking.com/searchresults.html?ss=Rishikesh&...",
  "partner": { "id": "booking", "name": "Booking.com", "category": "hotel" },
  "redirectId": "...",
  "isExternal": true,
  "dataStatus": "EXTERNAL",
  "disclaimer": "You are leaving TripWeaver. The partner controls prices, availability and the booking contract..."
}
```

### Recorded confirmations

A signed-in user may record an external confirmation (`POST /api/bookings`). It is stored with `status: "EXTERNAL_CONFIRMED"` and `verifiedByTripWeaver: false`. The UI repeats that TripWeaver does not verify it.

### Amadeus

`AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` are reserved in `.env.example` for a future licensed flight integration. **No Amadeus client is implemented**, and no live flight inventory is shown. Do not add Amadeus credentials expecting flight data until an integration and contract are in place.

---

## 7. Supabase

| Item | Value |
| --- | --- |
| Purpose | PostgreSQL, Auth, RLS. Storage is not used by this release. |
| Backend client | `backend/src/integrations/supabase.js` (REST + Auth) |
| Browser exposure | Only the Worker URL is public. Anon/service keys are not written into the frontend. |
| Normal data access | User JWT → PostgREST → RLS |
| Service-role access | Invite lookup and public shared reads only |
| Auth flows | Signup, password grant, refresh grant, user lookup, update user, admin delete user on account deletion |
| Failure | `503 SUPABASE_NOT_CONFIGURED` or a provider error mapped to a user-safe message |

The frontend never talks to Supabase directly in the default architecture. It calls the Worker, which proxies Auth and data. `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` exist in `.env.example` for future direct-to-Supabase options but are not required.

**Unverified:** no live Supabase project has been connected in this environment. The database script has been statically parsed but not executed against Supabase.

---

## 8. Cloudflare

| Service | Role | Configuration |
| --- | --- | --- |
| Workers | Hosts the API | `backend/wrangler.toml`, `nodejs_compat`, observability enabled |
| Pages | Hosts the static frontend | Build `npm run build`, output `dist`, headers in `frontend/_headers` |
| Secrets | Runtime configuration | `wrangler secret put ...` |
| CORS | Origin allow-list | `APP_ORIGIN`, `CORS_ORIGINS`, localhost and `*.pages.dev` in production |

The Worker has no KV, D1, R2, Durable Objects or Queues bindings. Rate limiting is in-memory per isolate. Demo data is process-local. Use Supabase for durable shared state.

### Production CSP

`frontend/_headers` sets:

```
default-src 'self';
script-src 'self' https://unpkg.com https://cdn.jsdelivr.net;
style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com;
font-src 'self' https://fonts.gstatic.com data:;
img-src 'self' data: blob: https://unpkg.com https://thumb.wikimedia.org
        https://upload.wikimedia.org https://*.tile.openstreetmap.org https://tile.openstreetmap.org;
connect-src 'self' https://*.supabase.co https://*.workers.dev;
frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

If you deploy the API on a custom domain, add it to `connect-src`. If you add new image or font hosts, add them there too and document why.

---

## 9. Attribution summary

| Source | Attribution | Licence |
| --- | --- | --- |
| OpenStreetMap | © OpenStreetMap contributors | ODbL |
| Open-Meteo | Weather data by Open-Meteo.com | CC BY 4.0 |
| Wikipedia | Links and summaries from Wikipedia | CC BY-SA |
| Wikimedia Commons | Per-image author, licence and file page | Varies per image |
| OSRM | Routing via OSRM; map data © OpenStreetMap contributors | ODbL |
| OpenRouteService | Routing via OpenRouteService | OSM ODbL |
| Overpass | Nearby places from OpenStreetMap via Overpass | ODbL |
| Leaflet | Leaflet BSD-2-Clause | BSD-2-Clause |
| Chart.js | Chart.js MIT | MIT |
| Lucide | Lucide ISC | ISC |
| Day.js | Day.js MIT | MIT |
| Google Fonts | Fraunces and Manrope via Google Fonts | OFL |

The in-app About page and `/api/attribution` surface these notices.

---

## 10. Integration test matrix

| Integration | Demo mode | With credentials | Automated coverage |
| --- | --- | --- | --- |
| Open-Meteo | Live when network allows | Same | Browser test searches Jaipur; API smoke checks validation and shape. |
| OSRM | Live when network allows | Same | Browser test runs a road trip; fallback is unit-safe. |
| OpenRouteService | Not configured | Untested here | Code path only. |
| Gemini | Fallback | Untested here | Planner fallback and save flow are browser-tested. |
| Wikipedia | Live when network allows | Same | API smoke does not require a successful upstream call. |
| Overpass | Live when network allows | Same | Not exercised by the browser sweep; API failure path is explicit. |
| Supabase | Demo store | Untested here | Data adapter is exercised through the demo store; schema is static-checked. |
| Booking partners | URL building and redirect logging | Same | Browser test verifies an external https hand-off. |

Anything marked “untested here” must be verified in the target environment before claiming production readiness.
