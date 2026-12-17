# TripWeaver

**Your India trip, planned in minutes.**

TripWeaver is a free AI-powered travel planner for destinations across India. Describe a trip and the server asks an AI provider for a structured itinerary, shown as a day-by-day plan with activities and practical notes. Signed-in travellers can save plans to MySQL, share them with a public link, compare transport options between any two places, and jump to stay and booking platforms.

<p>
  <img alt="Node.js 18+" src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white">
  <img alt="Express 5" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white">
  <img alt="MySQL 8" src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white">
  <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/Frontend-Vanilla%20JS-F7DF1E?logo=javascript&logoColor=black">
  <img alt="Firebase Auth" src="https://img.shields.io/badge/Auth-Firebase-FFCA28?logo=firebase&logoColor=black">
  <img alt="Leaflet" src="https://img.shields.io/badge/Map-Leaflet-199900?logo=leaflet&logoColor=white">
</p>

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Configure `.env`](#configure-env)
- [Database](#database)
- [Plan Your Route](#plan-your-route)
- [API overview](#api-overview)
- [Security notes](#security-notes)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Data sources and credits](#data-sources-and-credits)
- [Troubleshooting](#troubleshooting)

## Features

**Plan**
- AI itinerary generator for 1-14 day trips, with pace, interests and free-text notes
- Structured, validated day-by-day itineraries with activities, packing list and travel tips
- Destination suggestions covering all 28 states and 8 union territories
- Save trips, copy a share link, toggle public/private, or delete them

**Stay**
- Validated stay search (place, dates, adults, rooms)
- Links to Booking.com, MakeMyTrip and Goibibo

**Travel**
- Multi-modal route planner for any city, town or village in India
- Nearest airport, railway station and bus hub detection at both ends
- Cab, train, bus and flight options, including cab legs to reach hubs
- Estimated fare ranges, changes, transfer buffers and overnight-break hints
- Option categories: Best Value, Fastest, Cheapest, Comfortable
- Leaflet map of the selected route and its stops
- Per-leg **Check and book** links and **Find a stay here** for overnight breaks

**Account**
- Email/password and Google sign-in through Firebase Authentication
- HTTP-only opaque session cookie; the Firebase client session is discarded after sign-in
- Public read-only shared itineraries at `/shared/:publicId`

**Craft**
- Responsive vanilla HTML/CSS/ES-module frontend with no build step
- Helmet CSP, API rate limits, Zod validation and parameterised SQL
- Server-side caching and throttling for all third-party routing calls

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | Plain HTML, CSS and vanilla JavaScript ES modules |
| Map | Leaflet 1.9.4 (vendored) with OpenStreetMap tiles |
| Firebase web SDK | Pinned to `10.14.1`, loaded from `https://www.gstatic.com/firebasejs/10.14.1/` |
| Backend | Node.js 18+ and Express 5 |
| Database | MySQL 8 via `mysql2/promise` connection pool |
| Authentication | Firebase Authentication; verified with `firebase-admin` |
| AI | Server-side REST calls to OpenAI, Anthropic or Gemini |
| Validation | Zod |
| Security | Helmet, express-rate-limit, HTTP-only SameSite cookies, origin checks |

No frontend framework, bundler or frontend npm package is used. There is no frontend build step.

## Requirements

- Node.js **18 or newer**
- MySQL **8 or newer**
- A Firebase project with:
  - Email/Password enabled
  - Google enabled
  - A web app registration
  - A service account key
  - `localhost` and your production domain added under Authentication -> Settings -> Authorized domains
- An API key for one supported AI provider

## Quick start

```powershell
cd TripWeaver
npm install
Copy-Item .env.example .env
# Fill in .env (see below)
npm run db:init
npm run dev
```

Open <http://localhost:3000>.

For a production-style start:

```powershell
npm start
```

The bundled transport and place snapshots ship with the app, so no data build is needed to run it.

## Configure `.env`

The app loads environment variables with `dotenv`. Start from `.env.example`:

```powershell
Copy-Item .env.example .env
```

### Application

```dotenv
NODE_ENV=development
PORT=3000
HOST=0.0.0.0
APP_ORIGIN=http://localhost:3000
TRUST_PROXY=false
SESSION_TTL_DAYS=7
COOKIE_SECURE=false
```

Set `COOKIE_SECURE=true` and `NODE_ENV=production` behind HTTPS. If you deploy behind Nginx, a load balancer or another reverse proxy, set `TRUST_PROXY` appropriately (often `1`) so rate limiting and secure-cookie handling see the real client connection.

### MySQL

```dotenv
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=tripweaver
MYSQL_PASSWORD=your-strong-password
MYSQL_DATABASE=tripweaver_app
MYSQL_CONNECTION_LIMIT=10
MYSQL_SSL=false
```

A local setup might look like this in the MySQL client:

```sql
CREATE DATABASE IF NOT EXISTS tripweaver_app
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'tripweaver'@'localhost'
  IDENTIFIED BY 'your-strong-password';

GRANT ALL PRIVILEGES ON tripweaver_app.* TO 'tripweaver'@'localhost';
FLUSH PRIVILEGES;
```

You can also let `npm run db:init` create the database if the configured MySQL user has permission. The init script is idempotent for TripWeaver's own schema. It refuses to run against a database that already contains unrelated tables, so it will not overwrite another project's data.

### Firebase web configuration (public)

From Firebase Console -> Project settings -> Your apps -> Web app configuration:

```dotenv
FIREBASE_API_KEY=...
FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
FIREBASE_PROJECT_ID=your-project
FIREBASE_APP_ID=...
FIREBASE_MESSAGING_SENDER_ID=...
FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
```

These values are public identifiers, not secrets. They are served to the browser by `GET /api/config`.

### Firebase Admin configuration (server only)

From Firebase Console -> Project settings -> Service accounts -> Generate new private key:

```dotenv
FIREBASE_PROJECT_ID=your-project
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-...@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----\n"
```

`FIREBASE_PRIVATE_KEY` may be pasted with literal `\n` sequences; the server converts them to real line breaks.

Alternatives:

```dotenv
# One-line JSON
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}

# Or Google Application Default Credentials
GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\service-account.json
```

Never expose the service account, private key or Admin credentials to the browser.

### AI provider configuration (server only)

Choose one provider and a model currently available to your account:

```dotenv
# OpenAI
AI_PROVIDER=openai
AI_MODEL=gpt-4o-mini
OPENAI_API_KEY=...

# Anthropic
# AI_PROVIDER=anthropic
# AI_MODEL=your-anthropic-model
# ANTHROPIC_API_KEY=...
# ANTHROPIC_VERSION=2023-06-01

# Gemini
# AI_PROVIDER=gemini
# AI_MODEL=your-gemini-model
# GEMINI_API_KEY=...

AI_MAX_OUTPUT_TOKENS=8192
AI_TIMEOUT_MS=90000
```

Model names change over time. Set `AI_MODEL` to a model your provider account can use. For long itineraries, raise `AI_MAX_OUTPUT_TOKENS` if your chosen model supports a larger output.

### Journey planner overrides (optional)

```dotenv
PHOTON_URL=https://photon.komoot.io
OSRM_URL=https://router.project-osrm.org
ROUTE_UPSTREAM_TIMEOUT_MS=10000
ROUTE_UPSTREAM_MIN_INTERVAL_MS=1000
```

The defaults point at the public Photon and OSRM demo services. They are fine for light testing; self-host or use a commercial instance for production traffic.

## Database

```powershell
npm run db:init
```

Tables created:

- `users` - Firebase UID, profile fields and login timestamps
- `sessions` - hashed opaque session tokens and expiry
- `trips` - saved trip brief, structured itinerary, sharing state and public ID
- `app_meta` - schema-version marker used by the init script

The app uses `mysql2/promise` with a pooled connection and parameterised queries. No password hashes are stored.

## Plan Your Route

The journey planner works for any city, town or village in India and builds multi-modal options between two places.

### Finding places

- The From/To fields load a local index of **4,328 Indian cities and towns with coordinates** (`public/data/india-places.json`). Clicking an empty field shows popular places; typing filters the full index instantly.
- Live **Photon** search (OpenStreetMap based, India only, server-proxied) fills in villages and other places the index does not cover. Both result sets are merged and deduplicated.
- Public Nominatim is not used for autocomplete.

### Building routes

- Nearest airports, railway stations and bus hubs are found at both ends, then connected with OSRM road distances.
- Airports come from **OpenFlights**, railway stations from **Indian Railway Data**, and bus hubs from **OpenStreetMap** (see `THIRD_PARTY_NOTICES.md`). The snapshots are bundled in `server/data/`.
- Road distance, driving time and map lines come from **OSRM** over OpenStreetMap data.
- Every assumed speed, fare rate, transfer buffer, search radius and pruning threshold lives in `server/route-estimates.js`.
- Results are labelled **Estimated** throughout. Direct flights are only called direct when the archived OpenFlights route data lists the airport pair; every other train, bus or flight option says **"Possible route, check availability"**.
- Impractical connections are dropped (excessive access time, too many changes, or far slower than driving).
- The page is login protected and the API requires a session. Server-side responses are cached (places for a day, road routes for a week, plans for 15 minutes) and upstream calls are throttled.

### Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/route-planner/places?q=...` | India-only place autocomplete |
| `GET` | `/api/route-planner/plan?fromLat=...&fromLon=...&toLat=...&toLon=...&fromLabel=...&toLabel=...&date=...&travellers=...` | Multi-modal options |
| `GET` | `/api/route-planner/drive?fromLat=...&fromLon=...&toLat=...&toLon=...` | Road geometry for the selected route |

## Find Stays platform links

`public/js/stay-platforms.js` contains every stay-platform URL builder and the clearly marked `AFFILIATE_IDS` object.

The platform search-parameter formats could not be verified, so each card links to the platform's official hotels page and tells the traveller to enter their city, dates, adults and rooms there. Do not add query parameters by guesswork. When a format is verified, add it to that file using `URLSearchParams` so user input is encoded. Affiliate IDs should only be appended after the affiliate programme confirms its parameter format.

## Run

Development with automatic restart:

```powershell
npm run dev
```

Normal start:

```powershell
npm start
```

The server logs the URL, for example `http://localhost:3000`.

On Windows, both MySQL and the app can run as services so they start with the machine. For MySQL, install the service with `mysqld --install`. For the Node app, use a service wrapper such as [NSSM](https://nssm.cc/) (`nssm install TripWeaver "C:\Program Files\nodejs\node.exe" "server\index.js"` plus the project directory as the working directory).

## API overview

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server and database health |
| `GET` | `/api/config` | Public | Non-secret Firebase web configuration |
| `POST` | `/api/auth/session` | Firebase ID token | Verify Firebase sign-in and set the app session cookie |
| `GET` | `/api/auth/me` | Session | Current user |
| `DELETE` | `/api/auth/session` | Public | Clear the session cookie and revoke the session |
| `POST` | `/api/itineraries/generate` | Session | Generate an itinerary with the configured AI provider |
| `GET` | `/api/route-planner/places` | Session | India-only place autocomplete |
| `GET` | `/api/route-planner/plan` | Session | Multi-modal route options |
| `GET` | `/api/route-planner/drive` | Session | Road geometry for the map |
| `GET` | `/api/trips` | Session | Paginated list of the user's trips |
| `POST` | `/api/trips` | Session | Save a generated itinerary |
| `GET` | `/api/trips/:id` | Owner | Full saved trip |
| `PATCH` | `/api/trips/:id` | Owner | Change title or public sharing |
| `DELETE` | `/api/trips/:id` | Owner | Delete a trip |
| `GET` | `/api/shared/:publicId` | Public | Read-only view of a shared trip |

Authentication flow:

1. The browser signs in with the Firebase web SDK.
2. The browser sends the Firebase ID token once to `POST /api/auth/session`.
3. `firebase-admin` verifies the token.
4. The server creates a random opaque session token, stores only its SHA-256 hash in MySQL, and sets it as an HTTP-only `SameSite=Lax` cookie.
5. The Firebase client session is signed out. Subsequent API requests use the app session cookie.

## Security notes

- AI keys and Firebase Admin credentials stay on the server.
- Session tokens are random, hashed at rest and expire after `SESSION_TTL_DAYS`.
- Unsafe API requests are checked against the configured/request origin in addition to `SameSite` cookies.
- All SQL values are bound parameters; dynamic update columns are whitelisted.
- Itinerary content is rendered with DOM text nodes, never injected as HTML.
- Shared trip responses omit owner information.
- Trips are private by default and can be made public or private again.
- Helmet sets CSP, HSTS in production, framing protection and related headers.
- Rate limits apply globally (300 requests / 15 min) and more tightly to sign-in (30 / 15 min), AI generation (10 / hour), route planning (40 / 15 min) and place search (180 / 15 min).

For production:

```dotenv
NODE_ENV=production
COOKIE_SECURE=true
APP_ORIGIN=https://your-domain.example
TRUST_PROXY=1
```

Serve over HTTPS, use a least-privilege MySQL user, keep `.env` out of version control, and add your production domain to Firebase's authorized domains.

## Project structure

```text
TripWeaver/
├── public/
│   ├── index.html, about.html, login.html, register.html,
│   │   generator.html, find-stays.html, plan-route.html, trips.html,
│   │   shared.html, 404.html, 500.html
│   ├── assets/
│   │   ├── favicon.svg
│   │   ├── hero-video.mp4
│   │   └── destinations/ (home-page destination photos)
│   ├── data/india-places.json
│   ├── css/styles.css
│   ├── vendor/leaflet/
│   └── js/
│       ├── app.js, api.js, nav.js, ui.js, firebase-client.js,
│       │   itinerary-view.js, pdf-export.js, india-destinations.js,
│       │   stay-platforms.js, transport-platforms.js, route-planner.js
│       └── pages/
│           ├── auth-common.js, login.js, register.js
│           ├── generator.js, find-stays.js, plan-route.js, trips.js, shared.js
├── server/
│   ├── index.js, app.js, config.js, db.js, errors.js, firebase.js,
│   │   schemas.js, validation.js, route-estimates.js
│   ├── data/
│   │   ├── airports-in.json
│   │   ├── air-routes-in.json
│   │   ├── rail-stations-in.json
│   │   └── bus-stations-in.json
│   ├── middleware/auth.js, middleware/rate-limits.js
│   ├── routes/auth.js, routes/config.js, routes/health.js,
│   │   routes/itineraries.js, routes/route-planner.js, routes/shared.js, routes/trips.js
│   ├── services/itinerary-ai.js, services/session.js, services/photon.js,
│   │   services/osrm.js, services/route-cache.js, services/route-engine.js,
│   │   services/transport-hubs.js, services/geo.js
│   ├── scripts/init-db.js, scripts/build-transport-data.js,
│   │   scripts/test-route-engine.js
│   └── sql/schema.sql
├── .env.example
├── package.json
├── THIRD_PARTY_NOTICES.md
└── README.md
```

## Testing

The journey planner has a development check suite:

```powershell
npm run test:route
```

It exercises place search, hub lookup, OSRM road routing, full plans for a village-to-city pair, a short trip and a long trip, plus the HTTP endpoints (validation, past-date rejection and login protection). It calls the real Photon and OSRM services, so it needs internet access and is polite to the public instances. MySQL is not required.

To refresh the bundled transport snapshots:

```powershell
npm run data:build
npm run data:build -- --bus-hubs
```

The first rebuilds airports and railway stations; `--bus-hubs` also refreshes bus stations from OpenStreetMap via Photon.

## Data sources and credits

Full attributions and licences are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). In short:

- **Countries States Cities Database** (ODbL 1.0) - destination suggestions and the local place index
- **OpenStreetMap** contributors (ODbL 1.0) - place search, map data, bus hubs
- **Photon** (Apache 2.0) - geocoding software
- **OSRM** (BSD-2-Clause) - road routing software
- **OpenFlights** (ODbL 1.0) - Indian airports and archived air routes
- **Indian Railway Data** by prasenjit-27 (MIT) - railway stations
- **Leaflet** (BSD-2-Clause) - map library
- **Wikimedia Commons** photographers - home-page destination photos

OpenStreetMap tiles are used under the OSM Foundation tile usage policy; use an appropriate tile provider for production traffic.

## Troubleshooting

**`ECONNREFUSED` or database unavailable**
Start MySQL, confirm the host/port in `.env`, and check that the user can connect.

**`ER_ACCESS_DENIED_ERROR`**
Check `MYSQL_USER`, `MYSQL_PASSWORD` and the user's host grant.

**`db:init` says the database contains tables not created by TripWeaver**
The configured database already belongs to another project. Set `MYSQL_DATABASE` to a new, empty database name. Nothing is dropped automatically.

**Firebase sign-in fails with `auth/unauthorized-domain`**
Add `localhost` and your production host under Firebase Authentication -> Settings -> Authorized domains.

**Google popup is blocked**
Allow popups for the site and try again.

**The From/To dropdown is empty**
The field needs a session; if the page silently redirects to login, sign in first. If only Photon is unreachable, the local city index still works for cities and towns.

**`AI_NOT_CONFIGURED`**
Set `AI_PROVIDER`, `AI_MODEL` and the matching provider API key in `.env`, then restart the server.

**`AI_INVALID_RESPONSE`**
The model returned truncated or malformed JSON. Retry. For long trips, use a model with a larger output limit and raise `AI_MAX_OUTPUT_TOKENS`.

**Generator page redirects to login**
This is expected when there is no active session. Sign in first.
