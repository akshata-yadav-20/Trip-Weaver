# TripWeaver India — Database Documentation

TripWeaver uses **Supabase PostgreSQL**. `database/schema.sql` is a complete, idempotent, single-file setup script intended for the Supabase SQL Editor. It creates extensions and helper functions, 38 tables, constraints, indexes, row-level security, `updated_at` triggers, an Auth mirror trigger, and demo seed rows.

> **Verification status:** the schema has been parsed statically (234 statements, 38 tables) and checked for foreign keys, indexes, triggers and policies. It has **not** been executed against a live Supabase project in this environment. Run it in a disposable Supabase project and inspect the notices before production use.

- File: `database/schema.sql`
- Generator: `scripts/generate-seed.mjs` (`npm run seed:sql` regenerates the file)
- Tables: **38**
- Explicit indexes: **30**
- Inline `UNIQUE` constraints: **9**
- Foreign-key references: **50**
- `CHECK` constraints: **16** (2 named)
- `updated_at` triggers: **22**
- RLS policies: **67**
- Seed `INSERT` statements: **24**

---

## 1. How to apply

1. Create a Supabase project.
2. Open **SQL Editor** → **New query**.
3. Paste the entire contents of `database/schema.sql`.
4. Run it. The script is idempotent: `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `DROP TRIGGER IF EXISTS`, and a policy-reset block allow re-runs.
5. Confirm the expected objects:

```sql
select count(*) from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE';

select tablename, policyname from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

6. In **Authentication → Providers**, configure email/password (and any OAuth provider you intend to use). The API proxies Supabase Auth; it does not store Supabase passwords.

### Service-role key

The Worker uses the Supabase **service-role key** only for:

- Looking up an invite code so a non-member can join a group.
- Reading a public shared itinerary through the service-side store.

Normal reads and writes use the signed-in user's JWT, so RLS is enforced. The service-role key must be set with `wrangler secret put SUPABASE_SERVICE_ROLE_KEY` and must never reach the browser.

### Seed data and Supabase Auth

The seed block inserts profile rows for `demo@tripweaver.in`, `admin@tripweaver.in` and `ananya@example.com` so the local demo store and a fresh database share deterministic IDs. These rows are **not** Supabase Auth users. In a live Supabase project:

- Register accounts through `/register` (or the Supabase dashboard).
- The `on_auth_user_created` trigger mirrors each new `auth.users` row into `public.users`.
- Do not rely on the seeded demo passwords in Supabase mode; those PBKDF2 hashes only exist in the Node demo store.
- Seeded demo trips belong to the seeded profile ID. A new Auth user gets a new UUID, so seeded demo content is not attached to their account.

If you want a clean production database, delete the seed block (everything after the `Seed data` marker) before running, or run `delete` statements for the demo UUIDs afterwards.

---

## 2. Entity map

```
states ──< cities ──< destinations ──< attractions
                  │             ├──< hotels
                  │             ├──< restaurants ──< food_items (by destination + specialty)
                  │             ├──< activities
                  │             └──< festivals (city scope)
categories >── destinations (array of category IDs)
booking_partners, transport_corridors, rail_corridors, packing_templates   (reference)
users ──< user_preferences
      ├──< itineraries ──< itinerary_days ──< itinerary_activities
      │        ├──< trip_expenses
      │        ├──< trip_travellers
      │        ├──< packing_lists ──< packing_items
      │        └──< travel_journal
      ├──< saved_routes / saved_destinations / saved_hotels
      ├──< bookings / booking_redirects
      ├──< notifications
      ├──< reviews ──< review_helpful
      ├──< price_alerts
      ├──< route_searches
      └──< travel_groups (owner) ──< group_members / group_votes / group_expenses
```

`itineraries` stores the full day/activity structure in normalized tables (`itinerary_days`, `itinerary_activities`) and also accepts a JSONB `plan` payload from the AI planner. The services map between the nested plan shape and the relational rows.

---

## 3. Table catalogue

### 3.1 Reference and content tables (public read)

| # | Table | Purpose | Key relationships |
| ---: | --- | --- | --- |
| 1 | `states` | Indian states/regions used by filters and festival scope. | Referenced by `cities`, `destinations`. |
| 2 | `cities` | Cities with coordinates, airport/rail flags and codes. Used by journey planning and typeahead. | `state_id → states`; referenced by `destinations`, `transport_corridors`, `rail_corridors`, `festivals`. |
| 3 | `categories` | Destination categories with icon and description. | Referenced conceptually by `destinations.categories` (text array). |
| 4 | `destinations` | Curated destination guides: summary, coordinates, budget bands, categories, images, best season, safety and editorial fields. | `city_id → cities`, `state_id → states`; parent of attractions, hotels, restaurants, activities, reviews, saved rows. |
| 5 | `attractions` | Curated things to see, including hidden corners. | `destination_id → destinations` (`ON DELETE CASCADE`). |
| 6 | `hotels` | Curated stay **styles**, not live inventory. Price is an indicative `price_from`. | `destination_id → destinations` (`SET NULL`). |
| 7 | `restaurants` | Curated restaurants and specialty dishes. | `destination_id → destinations` (`SET NULL`). |
| 8 | `food_items` | Curated regional dishes with type and where-to-try notes. | `destination_id → destinations` (`SET NULL`). |
| 9 | `activities` | Curated experiences with duration and indicative cost. | `destination_id → destinations` (`SET NULL`). |
| 10 | `festivals` | Festival calendar with month, date window, scope, category and a verified flag. Lunar dates are windows, not fixed days. | `city_id → cities` (`SET NULL`). |
| 11 | `packing_templates` | Built-in packing lists keyed by season/trip type, stored as `TEXT[]`. | None. |
| 12 | `booking_partners` | External partners, categories, prefill capability and notes. | None. Redirects reference partner IDs as text. |
| 13 | `transport_corridors` | Curated intercity corridors with mode, duration, fare band, comfort and status. | `origin_city_id`, `destination_city_id → cities`. |
| 14 | `rail_corridors` | Curated rail corridors with train category and estimated duration. | `origin_city_id`, `destination_city_id → cities`. |

### 3.2 Identity and preferences

| # | Table | Purpose | Key relationships |
| ---: | --- | --- | --- |
| 15 | `users` | Application profile mirroring Supabase Auth users plus demo profiles. `role` is `user` or `admin`. Email is intentionally **not** unique to tolerate duplicate Auth emails and trigger upserts. | Referenced by nearly every user-owned table. |
| 16 | `user_preferences` | One row per user: transport, stay style, budget level, pace, interests array, dietary preference, currency. | `user_id → users` (unique, `CASCADE`). |

### 3.3 Trips and planning

| # | Table | Purpose | Key relationships |
| ---: | --- | --- | --- |
| 17 | `itineraries` | Trip header: title, destination, dates, travellers, budget, notes, public-share token and flag, JSONB `plan`, source/status. | `user_id → users`; `destination_id → destinations`; parent of days, travellers, packing lists, journal links, expenses. |
| 18 | `itinerary_days` | Ordered days with date, title and notes. | `itinerary_id → itineraries` (`CASCADE`); unique `(itinerary_id, day_number)`. |
| 19 | `itinerary_activities` | Timed activities with slot, duration, estimated cost, coordinates, lock/source. | `day_id → itinerary_days` (`CASCADE`). |
| 20 | `trip_expenses` | User-recorded expenses by category, amount and date. | `user_id → users`; optional `itinerary_id → itineraries` (`SET NULL`). |
| 21 | `trip_travellers` | Traveller names/ages/types for a trip. | `itinerary_id → itineraries` (`CASCADE`). |
| 22 | `saved_routes` | Saved origin/destination journeys with optional mode, fare, duration and note. | `user_id → users`. |
| 23 | `saved_destinations` | Saved destination guides. | `user_id → users`; `destination_id → destinations`; unique pair. |
| 24 | `saved_hotels` | Saved stay styles. | `user_id → users`; `hotel_id → hotels`; unique pair. |

### 3.4 Bookings and monitoring

| # | Table | Purpose | Key relationships |
| ---: | --- | --- | --- |
| 25 | `bookings` | User-recorded **external** booking confirmations. Not verified by TripWeaver. | `user_id → users`. |
| 26 | `booking_redirects` | Audit of external partner hand-offs (partner, category, entity, user agent). No payment data. | `user_id → users` (`CASCADE`). |
| 27 | `price_alerts` | Watchlist entries with target price. Status is always monitoring-unavailable until a licensed feed exists. | `user_id → users`. |
| 28 | `route_searches` | Optional route-search history for authenticated or anonymous analysis. | `user_id → users` (`SET NULL`). |

### 3.5 Groups

| # | Table | Purpose | Key relationships |
| ---: | --- | --- | --- |
| 29 | `travel_groups` | Group trip with destination, dates, description, invite code and owner. | `owner_id → users`; `destination_id → destinations`. |
| 30 | `group_members` | Membership with role (`owner`/`member`/`admin`) and status. Unique per group/user. | `group_id → travel_groups`; `user_id → users`; both `CASCADE`. |
| 31 | `group_votes` | One vote per user per option type, with option label. Unique `(group_id, user_id, option_type)`. | `group_id`, `user_id`. |
| 32 | `group_expenses` | Shared expenses with payer, split details and amount. | `group_id`, `user_id` (`CASCADE`). |

### 3.6 Packing, notifications, reviews and journal

| # | Table | Purpose | Key relationships |
| ---: | --- | --- | --- |
| 33 | `notifications` | In-app notifications with type, title, message, link and read timestamp. | `user_id → users` (`CASCADE`). |
| 34 | `packing_lists` | Packing list header with destination, dates, season, trip type and progress fields. | `user_id → users`; optional `itinerary_id`, `destination_id`. |
| 35 | `packing_items` | Checklist items with category, quantity and packed state. | `list_id → packing_lists` (`CASCADE`). |
| 36 | `reviews` | User reviews with rating, title, body, trip date, status and helpful count. One per user/destination is enforced in the service. | `user_id → users`; `destination_id → destinations` (`SET NULL`). |
| 37 | `review_helpful` | Helpful votes, unique per review/user. | `review_id → reviews`; `user_id → users` (`CASCADE`). |
| 38 | `travel_journal` | Personal travel journal entries with optional trip link and image URL. | `user_id → users`; optional `itinerary_id → itineraries`. |

There are **38 tables** in total. Supabase Auth's own `auth.users` table is separate; it is not referenced by a hard foreign key from `public.users` because Auth schema ownership and seed ordering make that fragile. The mirror trigger keeps profile rows aligned.

---

## 4. Constraints and indexes

### Unique constraints

| Table | Columns |
| --- | --- |
| `user_preferences` | `(user_id)` |
| `itinerary_days` | `(itinerary_id, day_number)` |
| `saved_destinations` | `(user_id, destination_id)` |
| `saved_hotels` | `(user_id, hotel_id)` |
| `group_members` | `(group_id, user_id)` |
| `group_votes` | `(group_id, user_id, option_type)` |
| `review_helpful` | `(review_id, user_id)` |
| `itineraries` | `(share_token)` |
| `travel_groups` | `(invite_code)` |

Additional service-level uniqueness: one review per user per destination; one preference row per user; group owner membership is created on group creation.

### Check constraints

Examples include:

- `users.role IN ('user', 'admin')`
- `festivals.month BETWEEN 1 AND 12` (or null)
- `itinerary_days.day_number >= 1`
- `packing_items.quantity BETWEEN 1 AND 99`
- `group_members.role IN ('owner', 'member', 'admin')`
- non-negative amounts for expenses, budgets and target prices
- rating range on reviews

### Indexes

30 explicit indexes cover:

- Every user-owned foreign key used by list screens (`itineraries.user_id`, expenses, saved items, bookings, groups, packing, notifications, reviews, journal, alerts, route searches).
- Itinerary nesting (`itinerary_days.itinerary_id`, `itinerary_activities.day_id`).
- Group lookups (`owner_id`, `invite_code`, members by group/user, votes, expenses).
- Content joins (`attractions`, `hotels`, `restaurants`, `activities`, `food_items` by `destination_id`).
- Share lookup (`itineraries.share_token`).

`invite_code` and `share_token` are unique and indexed; the services also generate high-entropy values. The explicit indexes support token lookup without a table scan.

### Timestamps

Most mutable tables have `created_at` and `updated_at` with `now()` defaults. A `set_updated_at()` trigger (22 triggers) keeps `updated_at` current on update. Tables without an `updated_at` column (for example `group_votes`, `group_expenses`, `review_helpful`, `booking_redirects`) intentionally have no trigger.

---

## 5. Row-level security

RLS is enabled on **all 38 public tables**. Content tables are publicly readable. User tables restrict access to the owner, with group-aware helper functions.

### Helper functions

| Function | Purpose |
| --- | --- |
| `public.is_group_member(target_group, target_user default auth.uid())` | `SECURITY DEFINER` membership check used by group policies without recursion. |
| `public.is_group_owner(target_group, target_user default auth.uid())` | `SECURITY DEFINER` owner check. |
| `public.shares_group_with(target_user)` | True when the current user shares any group with the target user; used to expose co-member names. |
| `public.handle_new_user()` | `SECURITY DEFINER` Auth trigger that mirrors `auth.users` into `public.users` with `ON CONFLICT (id)` upsert. |
| `public.set_updated_at()` | Generic `updated_at` trigger function. |

### Policy summary

| Data | Policy |
| --- | --- |
| Profiles | Read/update own row; read co-members; service role manages all. |
| Preferences | Owner only. |
| Itineraries | Owner manages; public can read `is_public = true`. |
| Days/activities/travellers | Readable when the parent itinerary is owned or public; writable only by the owner. |
| Expenses | Owner only. |
| Saved items | Owner only. |
| Bookings/redirects | Owner only. |
| Groups | Members/owner read; owner manages. |
| Memberships | Members read; a user may insert their own membership (join); a user or owner may delete. |
| Votes | Members read; a user manages their own vote; owner may moderate. |
| Group expenses | Members read; payer/owner manages. |
| Packing | Owner only, including items through the parent list. |
| Notifications | Owner only. |
| Reviews | Owner manages; published reviews are publicly readable; helpful votes are public to read and owner-managed. |
| Journal | Owner only. |
| Price alerts | Owner only. |
| Route searches | Owner or anonymous rows readable; owner manages. |
| Content | Public read for all 14 content/reference tables. |

The `DO $policy_reset$` block drops known policy names before recreating them, so the schema can be re-run without `already exists` errors.

### Service-role exceptions

Two flows deliberately bypass RLS through the Worker's service-role client:

1. **Invite-code lookup** before joining a group. The insert into `group_members` then runs with the user's JWT under `Users join groups`.
2. **Public shared itinerary reads** for token-based sharing, so a signed-out visitor can read a deliberately shared plan without broad `anon` policies on private tables.

No endpoint exposes the key, and the Worker never sends it to the browser.

---

## 6. Seed data

The seed block is wrapped in `DO $$ ... $$` and uses deterministic UUIDs that mirror `backend/src/store/demo-store.js`.

| Area | What is seeded |
| --- | --- |
| Users | Demo traveller, admin, one friend profile. |
| Content | 10 states, 76 cities, categories, 37 destinations, attractions, hotels, restaurants, dishes, activities, festivals, transport/rail corridors, booking partners and packing templates. |
| Demo itinerary | `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa` “Long weekend in Rishikesh”, 3 days, 8 activities, relative dates. |
| Group | `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb` “Rishikesh rafting crew”, invite `WANDER7`, members, votes and shared expenses. |
| Packing | “Rishikesh weekend kit” with 8 items. |
| Other | Saved destinations/hotels, one price watch, notifications, journal entry, trip expenses. |

Seed timestamps use `now()` and relative intervals so the demo remains plausible whenever the SQL is run. Content seeds use `ON CONFLICT DO NOTHING`; the demo profile block uses a targeted upsert.

### Resetting demo rows

To remove seeded user data from a live project:

```sql
delete from users where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);
```

Cascades remove the demo itineraries, groups, packing lists, notifications and other dependent rows. Content rows remain unless deleted explicitly.

---

## 7. Backup, migration and verification

- **Backups:** use Supabase's managed backups (plan-dependent). For free-tier projects, export with `pg_dump` before destructive changes.
- **Migrations:** this project ships one initialization script rather than timestamped migrations. For ongoing work, adopt the Supabase CLI (`supabase migration new`) and move changes into versioned migrations.
- **RLS audit:** after applying the schema, sign in as two different users and verify that each can read only their own itineraries, saved rows, bookings, journal, alerts and packing lists. Verify a public shared itinerary is readable signed-out and stops being readable when sharing is disabled.
- **Performance:** for large datasets, add composite indexes for the exact list queries (for example `(user_id, created_at desc)` on notifications and `(destination_id, status)` on reviews).
- **Storage:** Supabase Storage is not used by this implementation. Avatar and journal image fields accept validated `https` URLs only. If you add uploads, create a private bucket and signed-URL flow; do not make the bucket public by default.

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for the full Supabase setup sequence.
