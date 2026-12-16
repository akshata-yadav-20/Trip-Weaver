# TRIP WEAVER

**Your India trip, planned in minutes.**

TRIP WEAVER is a free AI-powered travel planner for destinations across India. A traveller describes a trip, the server asks an AI provider for a structured itinerary, and the result is shown as a day-by-day plan with activities and practical notes. Signed-in travellers can save plans to MySQL and create a public, read-only share link.

## What is included

- **Home** and **About / FAQ** pages
- **Register** and **Login** with Firebase email/password and Google sign-in
- **Itinerary Generator** (login required) for 1–14 day trips
- **Find Stays** (login required) with a validated stay search and links to Booking.com, MakeMyTrip and Goibibo
- **Plan Your Route** (login required) with sample multi-leg routes, calculated category winners and external booking links
- **My Trips** (login required) with view, share toggle, copy link and delete
- **Shared Itinerary** at `/shared/:publicId` (public, read-only)
- Server-side AI integration for **OpenAI**, **Anthropic** or **Gemini**
- MySQL 8 persistence with a connection pool
- Firebase ID-token verification on the server and an opaque, HTTP-only session cookie
- Responsive vanilla HTML/CSS/ES-module frontend
- State-first destination suggestions covering all 28 states and 8 union territories
- Helmet CSP, API rate limits, Zod validation and parameterised SQL

Destination suggestions use a filtered subset of the [Countries States Cities Database](https://github.com/dr5hn/countries-states-cities-database) under the ODbL 1.0 license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The destination field remains free text, so places outside the suggestion dataset can still be entered.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | Plain HTML, CSS and vanilla JavaScript ES modules |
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
  - `localhost` and your production domain added under Authentication → Settings → Authorized domains
- An API key for one supported AI provider

## Quick start

```powershell
cd C:\Users\Asus\Documents\yatraplan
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
MYSQL_USER=yatraplan
MYSQL_PASSWORD=your-strong-password
MYSQL_DATABASE=yatraplan_app
MYSQL_CONNECTION_LIMIT=10
MYSQL_SSL=false
```

A local setup might look like this in the MySQL client:

```sql
CREATE DATABASE IF NOT EXISTS yatraplan_app
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'yatraplan'@'localhost'
  IDENTIFIED BY 'your-strong-password';

GRANT ALL PRIVILEGES ON yatraplan_app.* TO 'yatraplan'@'localhost';
FLUSH PRIVILEGES;
```

You can also let `npm run db:init` create the database if the configured MySQL user has permission. The init script is idempotent for TRIP WEAVER's own schema. It refuses to run against a database that already contains unrelated tables, so it will not overwrite another project's data.

### Firebase web configuration (public)

From Firebase Console → Project settings → Your apps → Web app configuration:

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

From Firebase Console → Project settings → Service accounts → Generate new private key:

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

## Database

```powershell
npm run db:init
```

Tables created:

- `users` — Firebase UID, profile fields and login timestamps
- `sessions` — hashed opaque session tokens and expiry
- `trips` — saved trip brief, structured itinerary, sharing state and public ID
- `app_meta` — schema-version marker used by the init script

The app uses `mysql2/promise` with a pooled connection and parameterised queries. No password hashes are stored.

## Plan Your Route sample data

`public/js/route-sample-data.js` contains three illustrative city pairs: Indore → Manali, Mumbai → Goa and Delhi → Jaipur. Times, fares and providers are sample values, clearly labelled in the UI.

`public/js/route-planner.js` exposes `getRoutes(from, to, date)` as the single data-access function, so a real routing API can replace the sample lookup later. It also calculates:

- Total time including waiting
- Traveller-adjusted fares (cab/vehicle fares are not multiplied)
- Changes and late-night waiting
- Best Value, Fastest, Cheapest and Comfortable winners

Each leg's Book link opens an official transport platform main page. No search parameters are guessed.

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

## API overview

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server and database health |
| `GET` | `/api/config` | Public | Non-secret Firebase web configuration |
| `POST` | `/api/auth/session` | Firebase ID token | Verify Firebase sign-in and set the app session cookie |
| `GET` | `/api/auth/me` | Session | Current user |
| `DELETE` | `/api/auth/session` | Public | Clear the session cookie and revoke the session |
| `POST` | `/api/itineraries/generate` | Session | Generate an itinerary with the configured AI provider |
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
- Rate limits apply globally and more tightly to authentication and AI generation.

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
yatraplan/
├── public/
│   ├── index.html, about.html, login.html, register.html,
│   │   generator.html, find-stays.html, plan-route.html, trips.html,
│   │   shared.html, 404.html, 500.html
│   ├── assets/favicon.svg
│   ├── css/styles.css
│   └── js/
│       ├── app.js, api.js, nav.js, ui.js, firebase-client.js,
│       │   itinerary-view.js, pdf-export.js, india-destinations.js,
│       │   stay-platforms.js, route-sample-data.js, route-planner.js
│       └── pages/
│           ├── auth-common.js, login.js, register.js
│           ├── generator.js, find-stays.js, plan-route.js, trips.js, shared.js
├── server/
│   ├── index.js, app.js, config.js, db.js, errors.js, firebase.js,
│   │   schemas.js, validation.js
│   ├── middleware/auth.js, middleware/rate-limits.js
│   ├── routes/auth.js, routes/config.js, routes/health.js,
│   │   routes/itineraries.js, routes/shared.js, routes/trips.js
│   ├── services/itinerary-ai.js, services/session.js
│   ├── scripts/init-db.js
│   └── sql/schema.sql
├── .env.example
├── package.json
├── THIRD_PARTY_NOTICES.md
└── README.md
```

## Troubleshooting

**`ECONNREFUSED` or database unavailable**
Start MySQL, confirm the host/port in `.env`, and check that the user can connect.

**`ER_ACCESS_DENIED_ERROR`**
Check `MYSQL_USER`, `MYSQL_PASSWORD` and the user's host grant.

**`db:init` says the database contains tables not created by TRIP WEAVER**
The configured database already belongs to another project. Set `MYSQL_DATABASE` to a new, empty database name. Nothing is dropped automatically.

**Firebase sign-in fails with `auth/unauthorized-domain`**
Add `localhost` and your production host under Firebase Authentication → Settings → Authorized domains.

**Google popup is blocked**
Allow popups for the site and try again.

**`AI_NOT_CONFIGURED`**
Set `AI_PROVIDER`, `AI_MODEL` and the matching provider API key in `.env`, then restart the server.

**`AI_INVALID_RESPONSE`**
The model returned truncated or malformed JSON. Retry. For long trips, use a model with a larger output limit and raise `AI_MAX_OUTPUT_TOKENS`.

**Generator page redirects to login**
This is expected when there is no active session. Sign in first.
