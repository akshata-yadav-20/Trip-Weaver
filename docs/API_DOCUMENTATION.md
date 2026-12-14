# TripWeaver India — API Documentation

The TripWeaver API is a JavaScript REST service designed for **Cloudflare Workers**. It also runs under Node.js for local development and tests. All endpoints return JSON unless they are explicitly a calendar (`.ics`) download.

- Local base URL: `http://localhost:8787/api`
- Production base URL: your deployed Worker, for example `https://tripweaver-api.<account>.workers.dev/api`
- API version: `1.0.0`
- Content type: `application/json; charset=utf-8`
- No API key is required for public endpoints. User endpoints use a Bearer token.

> **Honesty rule:** route, hotel, food, activity and price data are curated, estimated or demonstration data. The API never presents them as live inventory. Weather, road geometry and nearby-place data are fetched live and labelled accordingly. Every important object carries `dataStatus` or an equivalent status field.

---

## 1. Response envelope

Every normal API response is wrapped:

```json
{
  "success": true,
  "data": { "...": "endpoint-specific" },
  "meta": {
    "requestId": "6956f8fc-586f-4126-93ea-13938ff3aab8",
    "durationMs": 51
  }
}
```

Errors use:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Origin and destination must be different.",
    "details": { "field": "destination" }
  },
  "requestId": "6956f8fc-586f-4126-93ea-13938ff3aab8"
}
```

- `requestId` is also returned in the `X-Request-Id` response header.
- Sensitive keys (`passwordHash`, `password_hash`, `accessToken`, `refreshToken`, `serviceKey`, `service_role_key`) are stripped recursively before serialization.
- Every JSON route, including `GET /api/health`, uses the envelope. Calendar (`.ics`) downloads are the intentional exception and return raw calendar text.

### Headers

| Header | Direction | Meaning |
| --- | --- | --- |
| `Authorization: Bearer <token>` | Request | Session token for authenticated routes. |
| `Content-Type: application/json` | Request | Required for `POST`, `PATCH` and `PUT` with a body. |
| `X-Request-Id` | Response | Correlation ID, also in the envelope meta. |
| `X-RateLimit-Limit` | Response | Request allowance for this bucket in the current window. |
| `X-RateLimit-Remaining` | Response | Remaining requests in the window. |
| `Retry-After` | Response | Seconds to wait after HTTP 429. |
| `Cache-Control: no-store` | Response | Default for API responses unless a route opts into caching. |
| `X-Content-Type-Options: nosniff` | Response | Security hardening. |
| `X-Frame-Options: DENY` | Response | Security hardening. |
| `Referrer-Policy: strict-origin-when-cross-origin` | Response | Security hardening. |
| `Permissions-Policy` | Response | Geolocation for self, camera/microphone off. |

CORS allows the configured app origin, local development origins, and (in production) `*.pages.dev` and `APP_ORIGIN`. Preflight `OPTIONS` requests return `204` with the CORS headers. A present but unapproved `Origin` receives `403 ORIGIN_NOT_ALLOWED`.

---

## 2. Authentication

### Modes

| Mode | When | Behaviour |
| --- | --- | --- |
| `demo` | `SUPABASE_URL` or `SUPABASE_ANON_KEY` is absent | Users live in the in-memory demo store, persisted to `.data/demo-store.json` during local development. Passwords use PBKDF2-SHA256. Sessions use an HMAC-signed token. |
| `supabase` | Both Supabase URL and anon key are present | Registration, login, refresh and user resolution are proxied to Supabase Auth. Normal data requests use the user's JWT so RLS applies. The service-role key is used only for invite lookup and public shared reads. |

### Demo token format

`base64url(payload).base64url(HMAC-SHA256(payload))`, with payload fields `sub`, `email`, `role`, `name`, `iat`, `exp`. Tokens are valid for **7 days**. Demo refresh tokens currently equal the access token.

### Supabase token flow

- `POST /api/auth/register` → Supabase `/auth/v1/signup`
- `POST /api/auth/login` → Supabase `/auth/v1/token?grant_type=password`
- `POST /api/auth/refresh` → Supabase `/auth/v1/token?grant_type=refresh_token`
- Each authenticated request resolves the user through Supabase `/auth/v1/user` (with a short in-process verification cache).

If Supabase signup requires email confirmation, the response has `requiresEmailConfirmation: true` and no session.

### Protected route rules

- `{ auth: true }` → `401 AUTH_REQUIRED` when no valid token is supplied.
- `{ auth: 'admin' }` → `403 ADMIN_ONLY` when the resolved user is not an administrator (an unauthenticated caller also receives `403` on these routes). The frontend `/admin` page is additionally guarded to the `admin` role. No destructive admin API routes exist in this release.
- Ownership checks are performed in each service. A request for another user's itinerary, saved row, booking, journal entry, review or expense returns `404` rather than leaking its existence.

---

## 3. Rate limiting

Rate limits use a per-client IP token bucket, held in Worker memory. Unlike a fixed-window counter, capacity refills continuously, so a short burst recovers in about a second instead of locking the caller out until the end of the minute. Development runs use a 10x allowance so local testing and rapid navigation do not exhaust production-shaped limits.

| Bucket | Requests / minute | Applied to |
| --- | ---: | --- |
| `read` | 600 | Default GET routes |
| `write` | 120 | Default mutating routes |
| `auth` | 20 | Register, login, refresh, password change, account deletion, export |
| `ai` | 15 | AI planning and assistant |
| `places` | 30 | Overpass nearby, Wikipedia summary/search |
| `weather` | 120 | Weather, air quality, destination weather, safety weather |
| `redirect` | 60 | External booking redirect generation |

When exceeded, the API returns `429 RATE_LIMITED` with a `Retry-After` header in seconds. The browser client automatically retries a GET once when `Retry-After` is two seconds or less. Writes are never auto-retried.

---

## 4. Error codes

| Code | Typical status | Meaning |
| --- | ---: | --- |
| `VALIDATION_ERROR` | 400 | Invalid or missing input. |
| `INVALID_JSON` | 400 | Request body is not a JSON object. |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Mutating request without JSON content type. |
| `PAYLOAD_TOO_LARGE` | 413 | Body exceeds the route limit (256 KB for writes). |
| `AUTH_REQUIRED` | 401 | No user session. |
| `SESSION_EXPIRED` | 401 | Token is invalid or expired. |
| `INVALID_CREDENTIALS` | 401 | Wrong email/password. |
| `FORBIDDEN` | 403 | Action not allowed for this user. |
| `ADMIN_ONLY` | 403 | Administrator required. |
| `ORIGIN_NOT_ALLOWED` | 403 | Browser origin rejected by CORS. |
| `NOT_FOUND` | 404 | Unknown endpoint or generic missing row. |
| `DESTINATION_NOT_FOUND` | 404 | Unknown destination ID. |
| `HOTEL_NOT_FOUND` | 404 | Unknown stay ID. |
| `ITINERARY_NOT_FOUND` | 404 | Unknown or inaccessible itinerary for its authenticated owner. |
| `GROUP_NOT_FOUND` | 404 | Unknown or inaccessible group. |
| `INVITE_NOT_FOUND` | 404 | Invalid invite code. |
| `REVIEW_NOT_FOUND` | 404 | Unknown review. |
| `REVIEW_EXISTS` | 409 | The user already reviewed this destination. |
| `EMAIL_IN_USE` | 409 | Registration email already exists. |
| `WEAK_PASSWORD` | 400 | Password does not meet the policy. |
| `RATE_LIMITED` | 429 | Too many requests. |
| `UPSTREAM_UNAVAILABLE` | 502 | A public data provider failed. |
| `WEATHER_UNAVAILABLE` | 502 | Open-Meteo could not be reached. |
| `WIKIPEDIA_UNAVAILABLE` | 502 | Wikipedia could not be reached. |
| `OVERPASS_UNAVAILABLE` | 503 | All Overpass endpoints failed. |
| `GEMINI_NOT_CONFIGURED` | 503 | AI call attempted without a key and without a usable fallback path. The plan endpoints normally fall back instead. |
| `GEMINI_RATE_LIMITED` | 429 | Gemini quota exceeded. |
| `GEMINI_ERROR` | 502 | Gemini returned an unusable response. |
| `SUPABASE_NOT_CONFIGURED` | 503 | Supabase-only operation attempted in demo mode. |
| `INTERNAL_ERROR` | 500 | Unhandled server error. Details are logged, not returned. |

Validation failures may include `error.details` with the offending field. The UI surfaces `error.message` directly.

---

## 5. Endpoint catalogue

### 5.1 Health and metadata

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Operational status: mode, environment, database, provider configuration, version, time. |
| GET | `/api/meta` | – | Categories, trip purposes, booking partners, transport providers, packing templates, rail-corridor count and the data-status legend. |
| GET | `/api/attribution` | – | Attribution text for Wikimedia, OpenStreetMap, Open-Meteo, Wikipedia and Overpass. |

### 5.2 Destinations and discovery

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/destinations` | – | Paginated destination summaries. |
| GET | `/api/destinations/:id` | optional | Full destination detail, images with licences, review summary, saved flag and status notes. |
| GET | `/api/destinations/:id/attractions` | – | Attractions for a destination. |
| GET | `/api/destinations/:id/hotels` | – | Curated stay styles for a destination. |
| GET | `/api/destinations/:id/restaurants` | – | Curated restaurants for a destination. |
| GET | `/api/destinations/:id/activities` | – | Curated activities/experiences for a destination. |
| GET | `/api/destinations/:id/weather` | – | Live Open-Meteo forecast for a destination. |
| GET | `/api/attractions` | – | Attractions with filters. |
| GET | `/api/categories` | – | Categories with destination counts and a representative image. |
| GET | `/api/states` | – | States and regions. |
| GET | `/api/cities` | – | City list, optional `q`. |
| GET | `/api/places/search` | – | Combined city/destination typeahead including coordinates. |
| GET | `/api/festivals` | – | Festival calendar, categories and honesty note. |
| GET | `/api/food` | – | Curated dishes, optionally filtered by destination. |
| GET | `/api/safety` | – | Emergency resources and general safety guidance. |
| GET | `/api/hotels` | – | Paginated curated stay styles. |
| GET | `/api/hotels/:id` | – | One stay style. |
| GET | `/api/restaurants` | – | Curated restaurants. |
| GET | `/api/activities` | – | Curated activities. |

#### `GET /api/destinations` query parameters

| Name | Type | Notes |
| --- | --- | --- |
| `q` | string | Free-text over name, state, tags and summary. |
| `stateId` / `state` | string | State ID, for example `uttarakhand`. |
| `category` | string | Category ID, for example `mountains`. |
| `region` | string | Region label used by the curated data. |
| `budget` | `budget` \| `mid` \| `comfort` | Daily-budget band filter. |
| `maxDailyBudget` | number | Mid-range daily budget ceiling in INR. |
| `featured`, `trending`, `weekend`, `offbeat`, `hiddenGems`, `budgetFriendly` | boolean | `true`/`1` flags. |
| `sort` | string | `featured`, `budget`, `name`, etc. See the UI for the exposed set. |
| `page` | number | 1-based, default 1. |
| `limit` | number | Default 12, max 48. |

#### `GET /api/hotels` query parameters

`destinationId`, `destinationName`, `type`, `q`, `minPrice`, `maxPrice`, `amenities` (comma-separated), `sort` (`price-asc`, `price-desc`, `destination`), `page`, `limit` (max 48).

#### `GET /api/festivals` query parameters

`month` (1–12), `category`, `state`, `verified=true`. Response items include `window`/`windowLabel`-style date windows and a `verified` flag. Lunar festivals are explicitly shown as windows, not fixed days.

#### `GET /api/food` query parameters

`destinationId`, `type` (`veg`, `non-veg`, `vegan`, `both`), `q`.

#### `GET /api/attractions`, `/api/activities`, `/api/restaurants`

Common filters: `destinationId`, `category`, `q`, hidden flags where relevant.

### 5.3 Weather, maps and open knowledge

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/weather?lat=&lng=&days=` | – | Live forecast. `days` 1–16, default 7. `placeName` is echoed if supplied. |
| GET | `/api/weather?destinationId=` | – | Forecast using seeded coordinates. |
| GET | `/api/weather/air-quality?lat=&lng=` | – | Live Open-Meteo air quality. |
| GET | `/api/places/nearby?lat=&lng=&radius=&groups=&limit=` | – | Overpass nearby places. `groups` is a comma-separated list; default attraction, museum, restaurant, cafe. |
| GET | `/api/wiki/summary?title=` or `?destinationId=` | – | Wikipedia summary with source URL and CC BY-SA metadata. |
| GET | `/api/wiki/search?q=&limit=` | – | Wikipedia search results. |

Weather and air quality are cached in Worker memory for 15 minutes. Overpass tries multiple mirrors and returns `OVERPASS_UNAVAILABLE` with an explanatory message if all fail.

### 5.4 Journey planning

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/routes/priorities` | – | Priorities, modes and the no-live-inventory note. |
| GET | `/api/routes/cities` | – | Route city graph. Filters: `q`, `hub=true`, `airport=true`, `rail=true`. Includes coordinates and codes. |
| GET | `/api/routes/suggest?q=` | – | Typeahead city suggestions. |
| POST | `/api/routes/search` | – | Route options for an origin/destination pair. |
| POST | `/api/routes/compare` | – | Same options plus cheapest/fastest/fewest-changes/most-comfortable badges. |
| POST | `/api/routes/multimodal` | – | Options requiring at least one change, with connection buffers. |
| POST | `/api/routes/break-journey` | – | Chain of stops with leg-by-leg options and overnight warnings. |
| POST | `/api/routes/road-trip` | – | OSRM/ORS road geometry plus editable fuel/toll/stay estimates. |
| GET | `/api/routes/distances?from=&to=` | – | Great-circle and factored road distance. |

#### Route search / compare body

```json
{
  "origin": "delhi",
  "destination": "rishikesh",
  "date": "2026-12-20",
  "priority": "balanced",
  "maxTransfers": 1,
  "limit": 24,
  "includeGeometry": true,
  "filters": {
    "modes": ["train", "bus"],
    "maxBudget": 4000,
    "maxDurationMin": 720,
    "minComfort": 4,
    "ac": true,
    "departureAfter": 300,
    "departureBefore": 1200
  }
}
```

- `origin` and `destination` are **city IDs**, not free text.
- `date` is optional but validated when supplied.
- `maxTransfers` is 0–2 for search/compare.
- `filters.modes` accepts `train`, `flight`, `bus`, `cab`, `self-drive`.
- Time filters are minutes after midnight.
- Options include `scheduleStatus: "ILLUSTRATIVE"`, `fareStatus: "ESTIMATED"`, `availability: "NOT_LIVE"` and a `dataStatus`.

#### Break-journey body

```json
{
  "stops": ["delhi", "jaipur", "udaipur"],
  "startDate": "2026-12-20",
  "priority": "balanced",
  "travellers": 2,
  "filters": { "modes": ["train", "bus"] }
}
```

At least 3 stops are required; stops must be unique and known. Each leg returns options and warnings. The frontend draws a straight-line overview because per-leg geometry is not returned.

#### Road-trip body

```json
{
  "origin": "jaipur",
  "destination": "jaisalmer",
  "extraNights": 1,
  "assumptions": {
    "mileage": 14,
    "fuelPrice": 106,
    "tollPerKm": 1.15,
    "nightlyStay": 3500
  }
}
```

You may instead send `originLat`, `originLng`, `destinationLat`, `destinationLng` and optional names. `dataStatus` is `LIVE_VERIFIED` only when live road geometry was returned; otherwise it is `ESTIMATED` with a fallback reason.

### 5.5 Authentication and profile

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | – | Create an account. Body: `fullName`, `email`, `password`. |
| POST | `/api/auth/login` | – | Sign in. Returns `user`, `token`, `refreshToken`, `expiresIn`. |
| POST | `/api/auth/refresh` | – | Body: `refreshToken`. |
| POST | `/api/auth/logout` | Bearer | Best-effort Supabase sign-out; demo returns `{ signedOut: true }`. |
| GET | `/api/auth/me` | Bearer | User, preferences, counts, mode, capabilities. |
| PATCH | `/api/auth/profile` | Bearer | Body: `fullName`, optional `avatarUrl` (https only). |
| POST | `/api/auth/change-password` | Bearer | Demo: `currentPassword`, `newPassword`. Supabase: `newPassword`. |
| DELETE | `/api/auth/account` | Bearer | Body must contain `confirm: "DELETE"`. Demo accounts are protected. |
| GET | `/api/profile/preferences` | Bearer | Travel defaults. Creates no row until saved. |
| PATCH | `/api/profile/preferences` | Bearer | Body: `preferredTransport`, `preferredAccommodation`, `budgetLevel`, `travelPace`, `interests[]`, `dietary`, `currency` (fixed INR). |
| GET | `/api/profile/notifications?unread=true` | Bearer | Notifications and unread count. |
| POST | `/api/profile/notifications/:id/read` | Bearer | Mark one notification read. |
| POST | `/api/profile/notifications/read-all` | Bearer | Mark all read. |
| GET | `/api/profile/saved` | Bearer | Saved destinations, routes and hotels. |
| POST | `/api/profile/saved/destinations` | Bearer | Body: `destinationId`, optional `note`. |
| DELETE | `/api/profile/saved/destinations/:id` | Bearer | Accepts saved-row ID or destination slug. |
| POST | `/api/profile/saved/routes` | Bearer | Body: `origin`, `destination`, optional `travelDate`, `priority`, `mode`, `fare`, `durationMin`, `note`. |
| DELETE | `/api/profile/saved/routes/:id` | Bearer | Remove a saved route. |
| POST | `/api/profile/saved/hotels` | Bearer | Body: `hotelId`, optional `note`. |
| DELETE | `/api/profile/saved/hotels/:id` | Bearer | Accepts saved-row ID or hotel ID. |
| GET | `/api/dashboard` | Bearer | Upcoming trips, totals, recent activity, saved counts. |
| GET | `/api/profile/export` | Bearer | Full account data export (rate-limited as `auth`). |
| GET | `/api/journal` | Bearer | Journal entries, newest first. |
| POST | `/api/journal` | Bearer | Body: `title`, `content`, optional `entryDate`, `imageUrl` (https), `itineraryId`. |
| PATCH | `/api/journal/:id` | Bearer | Update own entry. |
| DELETE | `/api/journal/:id` | Bearer | Delete own entry. |

**Password policy:** minimum 8 characters with at least one letter and one number. Emails are normalized to lowercase. Demo passwords are never stored in plaintext.

### 5.6 Itineraries, expenses and sharing

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/itineraries` | Bearer | Own itineraries with nested days/activities. |
| POST | `/api/itineraries` | Bearer | Create. Accepts `plan` as an alias for `days`. |
| GET | `/api/itineraries/:id` | Bearer | Own itinerary. |
| PATCH | `/api/itineraries/:id` | Bearer | Partial update; accepts `plan` alias. |
| PUT | `/api/itineraries/:id` | Bearer | Replace/update itinerary. |
| DELETE | `/api/itineraries/:id` | Bearer | Delete itinerary, days, activities and linked expenses. |
| POST | `/api/itineraries/:id/duplicate` | Bearer | Copy as a new draft. |
| POST | `/api/itineraries/:id/share` | Bearer | Enable public sharing; returns a token/URL. |
| DELETE | `/api/itineraries/:id/share` | Bearer | Disable sharing. |
| GET | `/api/itineraries/:id/calendar.ics` | Bearer | Calendar download for own trip. |
| GET | `/api/share/:token` | - | Public read-only itinerary. Unknown or disabled tokens return `404 NOT_FOUND`. |
| GET | `/api/share/:token/calendar.ics` | - | Public calendar download. |
| GET | `/api/trips/:id/expenses` | Bearer | Expenses for a trip. |
| POST | `/api/trips/:id/expenses` | Bearer | Body: `category`, `description`, `amount`, `currency`, `spentOn`, optional `paidBy`. |
| GET | `/api/trips/:id/budget` | Bearer | Budget summary, category totals and recent spend. |
| PATCH | `/api/expenses/:id` | Bearer | Update own expense. |
| DELETE | `/api/expenses/:id` | Bearer | Delete own expense. |
| GET | `/api/packing/templates` | – | Built-in template labels. |
| GET | `/api/packing/lists` | Bearer | Own lists with progress. |
| POST | `/api/packing/lists` | Bearer | Create a list. |
| POST | `/api/packing/generate` | Bearer | Generate from destination/season/days/trip type. |
| GET | `/api/packing/lists/:id` | Bearer | List with items. |
| PATCH | `/api/packing/lists/:id` | Bearer | Rename/update list. |
| DELETE | `/api/packing/lists/:id` | Bearer | Delete list. |
| POST | `/api/packing/lists/:id/items` | Bearer | Add item. |
| POST | `/api/packing/lists/:id/reset` | Bearer | Unpack all items. |
| PATCH | `/api/packing/items/:id` | Bearer | Toggle packed or edit label. |
| DELETE | `/api/packing/items/:id` | Bearer | Remove item. |

#### Itinerary draft example

```json
{
  "title": "Long weekend in Rishikesh",
  "destinationId": "rishikesh",
  "destinationName": "Rishikesh",
  "startDate": "2026-12-20",
  "endDate": "2026-12-22",
  "travellers": 2,
  "budget": 24000,
  "days": [
    {
      "date": "2026-12-20",
      "title": "Arrive and slow down",
      "notes": "Keep the first evening light.",
      "activities": [
        {
          "timeSlot": "evening",
          "startTime": "17:30",
          "title": "Ganga aarti at Triveni Ghat",
          "category": "sightseeing",
          "durationMin": 60,
          "estCost": 0,
          "source": "USER"
        }
      ]
    }
  ]
}
```

Activity fields: `timeSlot` (`morning`/`afternoon`/`evening`/`night`), `startTime` (`HH:MM`), `title` (required), `description`, `category`, `durationMin` (10–720), `estCost` (0–500000), `lat`, `lng`, `isLocked`, `source`, optional `id`. Every activity carries a status; plan costs are estimates.

### 5.7 Groups

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/groups` | Bearer | Groups the user belongs to. |
| GET | `/api/groups/dashboard` | Bearer | Upcoming group activity summary. |
| POST | `/api/groups` | Bearer | Body: `name`, optional `destinationId`, `startDate`, `endDate`, `description`. |
| POST | `/api/groups/join` | Bearer | Body: `inviteCode`. |
| GET | `/api/groups/:id` | Bearer | Group detail, members, votes, expenses and settlement. |
| PATCH | `/api/groups/:id` | Bearer | Owner update. |
| DELETE | `/api/groups/:id` | Bearer | Owner delete. |
| DELETE | `/api/groups/:id/members/:userId` | Bearer | Owner removes a member (owner protected). |
| POST | `/api/groups/:id/votes` | Bearer | Body: `optionType` (`destination`/`transport`/`stay`/`activity`/`date`), `optionId`, `optionLabel`. |
| DELETE | `/api/groups/:id/votes/:optionType` | Bearer | Clear the user's vote for a type. |
| GET | `/api/groups/:id/settlement` | Bearer | Equal-split balances and suggested transfers. No payments. |
| POST | `/api/groups/:id/expenses` | Bearer | Body: `description`, `amount`, `paidBy`, optional `splitWith[]`. |
| DELETE | `/api/groups/:id/expenses/:expenseId` | Bearer | Remove an expense the user paid for or owns. |

Group detail returns `voteResults` keyed by vote type, `currentUserVotes` as an array, and a `settlement` object with `balances` and `transfers`. Invite lookup uses the service-role store in Supabase mode so a non-member can join by code; the join is then performed through the user's own RLS-scoped store.

### 5.8 Reviews, bookings, price watch and safety

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/destinations/:id/reviews` | optional | Paginated reviews, summary and helpful state. |
| GET | `/api/reviews/mine` | Bearer | Own reviews. |
| POST | `/api/reviews` | Bearer | Body: `destinationId`, `rating` (1–5), `title`, `body`, optional `tripDate`. One review per destination. |
| PATCH | `/api/reviews/:id` | Bearer | Edit own review. |
| DELETE | `/api/reviews/:id` | Bearer | Delete own review. |
| POST | `/api/reviews/:id/helpful` | Bearer | Toggle helpful vote. |
| GET | `/api/booking/partners` | – | Enabled external partners and supported parameters. |
| POST | `/api/booking/redirect` | optional | Validate a partner and build an external URL. Records a redirect when signed in. |
| GET | `/api/bookings` | Bearer | External booking history: recorded redirects plus manually recorded confirmations (`redirects`, `confirmations`, honesty note). |
| POST | `/api/bookings` | Bearer | Record a confirmation: partner, entity, dates, reference. TripWeaver does not verify it. |
| DELETE | `/api/bookings/:id` | Bearer | Remove a recorded booking. |
| GET | `/api/price-alerts` | Bearer | Watchlist and `MONITORING_UNAVAILABLE` capability note. |
| POST | `/api/price-alerts` | Bearer | Body: `label`, `entityType`, `entityId`, `targetPrice`, `currency`. |
| DELETE | `/api/price-alerts/:id` | Bearer | Remove a watch. |
| GET | `/api/safety/alerts?destinationId=` | – | Curated guidance plus forecast-derived advisories when available. |
| GET | `/api/safety/emergency` | – | National emergency resources. |

Booking redirects never collect payment details. `POST /api/booking/redirect` returns the partner name, external URL, a disclaimer and a `dataStatus`. Prices and availability belong to the partner.

Price alerts are **watchlist entries only**. There is no licensed price feed and the API explicitly says so:

```json
{
  "items": [
    {
      "id": "...",
      "label": "Goa beach house under ₹4,000",
      "status": "MONITORING_UNAVAILABLE",
      "statusLabel": "Monitoring not active"
    }
  ],
  "capabilities": {
    "monitoringActive": false,
    "reason": "TripWeaver does not have a licensed live price or inventory provider. Watchlist entries do not send price-drop alerts."
  }
}
```

### 5.9 AI planner and assistant

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/ai/status` | – | Whether Gemini is configured, active model and fallback note. |
| POST | `/api/ai/plan` | – | Structured plan draft. Body: `prompt` (8–1000 chars), optional `days`, `travellers`, `budgetLevel`, `originId`, `startDate`. |
| POST | `/api/ai/assistant` | – | Grounded assistant. Body: `message` (1–800 chars), optional `history[]` of up to 6 turns. |
| POST | `/api/itineraries/generate` | Bearer | Generate a plan and save it as an itinerary in one call. |

AI behaviour:

- The deterministic rule-based plan is generated **first**.
- If Gemini is configured, a structured `generateContent` request is made with `responseMimeType: application/json` and a `responseSchema`, a 22-second timeout, and validated/normalized output.
- If Gemini is absent, rate-limited, times out, returns invalid JSON or fails validation, the rule-based plan is returned and labelled `source: "RULE_BASED"`.
- Gemini-derived plans are labelled `source: "GEMINI"`, `dataStatus: "DEMO"`, with a disclaimer that names, routes and costs were not verified against live inventory.
- The assistant answers with grounded guidance. It does not invent live schedules, prices, availability or bookings.

Plan response shape (abridged):

```json
{
  "title": "Four slow days in Rishikesh",
  "destinationId": "rishikesh",
  "destinationName": "Rishikesh",
  "startDate": "2026-12-20",
  "endDate": "2026-12-23",
  "travellers": 2,
  "source": "RULE_BASED",
  "dataStatus": "DEMO",
  "summary": "...",
  "days": [{ "date": "2026-12-20", "title": "...", "activities": [] }],
  "budget": { "currency": "INR", "transport": 0, "stay": 0, "food": 0, "activities": 0, "misc": 0, "total": 0 },
  "warnings": ["..."],
  "disclaimer": "AI-generated planning draft..."
}
```

---

## 6. Examples

### Register and call a protected route (demo mode)

```bash
curl -s -X POST http://localhost:8787/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"fullName":"Asha Rao","email":"asha@example.com","password":"Travel123"}'
```

```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "email": "asha@example.com", "fullName": "Asha Rao", "role": "user" },
    "token": "...",
    "refreshToken": "...",
    "expiresIn": 604800
  },
  "meta": { "requestId": "...", "durationMs": 88 }
}
```

```bash
curl -s http://localhost:8787/api/dashboard \
  -H "Authorization: Bearer <token>"
```

### Compare routes

```bash
curl -s -X POST http://localhost:8787/api/routes/compare \
  -H "Content-Type: application/json" \
  -d '{"origin":"delhi","destination":"rishikesh","date":"2026-12-20","priority":"balanced"}'
```

### Fetch live weather

```bash
curl -s "http://localhost:8787/api/weather?lat=26.9124&lng=75.7873&days=5&placeName=Jaipur"
```

Weather is `LIVE_VERIFIED`; if Open-Meteo is unreachable the API returns `WEATHER_UNAVAILABLE` rather than fake values.

### Create a public share

```bash
curl -s -X POST http://localhost:8787/api/itineraries/<id>/share \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"enabled":true}'
```

The response contains a share token. The public URL is `#/shared/<token>` in the frontend and `/api/share/<token>` in the API.

---

## 7. Operational notes

- **Cold starts:** the demo store is process-local. Under multiple Workers isolates, demo data is not shared. Use Supabase for any multi-instance deployment.
- **Rate-limit state:** also process-local. See section 3.
- **Idempotency:** not implemented as a first-class API feature. Creating bookings, reviews and price alerts is validated, but clients should avoid blind retries on mutations.
- **Time zones:** dates are ISO `YYYY-MM-DD`; timestamps are UTC ISO strings. Weather defaults to `Asia/Kolkata`.
- **Currency:** INR throughout. No currency conversion is performed.
- **Privacy:** exports include the user's own rows only. Public shares expose the itinerary and activities, not account data.
- **No payments:** no endpoint accepts card data. Booking is always an external hand-off.

For database structure see [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md). For provider configuration and limits see [API_INTEGRATIONS.md](API_INTEGRATIONS.md).
