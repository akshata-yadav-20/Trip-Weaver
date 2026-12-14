/* TripWeaver India — SQL schema & seed generator
 *
 * Runs: npm run seed:sql   ->   writes database/schema.sql
 *
 * The output is Postgres/Supabase-flavoured SQL. It is idempotent-ish for
 * development (CREATE TABLE IF NOT EXISTS) and intended to be pasted into the
 * Supabase SQL Editor. Rows marked with deterministic IDs match the demo store
 * so the local demo backend and Supabase mode share the same seed accounts:
 *
 *   demo@tripweaver.in  / Demo@1234
 *   admin@tripweaver.in / Admin@1234
 *
 * Supabase manages auth.users; this schema creates the public `users` profile
 * table keyed by the same UUID. A trigger mirrors new auth.users rows into it.
 * The FK is intentionally not declared so the deterministic demo seed can run
 * on a fresh project before any Supabase Auth users have been created.
 */

import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = 'database/schema.sql';

// Tables that have an updated_at column and should keep it fresh.
const UPDATED_AT_TABLES = [
  'states', 'destinations', 'hotels', 'users', 'user_preferences', 'itineraries',
  'itinerary_days', 'itinerary_activities', 'trip_expenses', 'trip_travellers',
  'saved_routes', 'saved_destinations', 'saved_hotels', 'bookings', 'travel_groups',
  'packing_lists', 'packing_items', 'notifications', 'reviews', 'travel_journal', 'price_alerts'
];

const UPDATED_AT_TRIGGERS = UPDATED_AT_TABLES.map((table) => [
  `DROP TRIGGER IF EXISTS trg_${table}_updated_at ON ${table};`,
  `CREATE TRIGGER trg_${table}_updated_at`,
  `  BEFORE UPDATE ON ${table}`,
  `  FOR EACH ROW EXECUTE FUNCTION set_updated_at();`
].join('\n')).join('\n\n');

// Seed plan mirrored into JSONB so Supabase mode (which reads `plan`) shows the
// same three-day demo itinerary as the in-memory store. __D1__..__D3__ are
// replaced with the same relative dates used by the normalized day rows.
const DEMO_PLAN_JSON = JSON.stringify([
  {
    id: 'd1000000-0000-4000-8000-000000000001',
    dayNumber: 1,
    date: '__D1__',
    title: 'Arrive, slow down, aarti at dusk',
    notes: 'Take the early train to Haridwar and a shared auto to Rishikesh.',
    estimatedCost: 2300,
    activities: [
      { id: 'a1000000-0000-4000-8000-000000000001', timeSlot: 'morning', startTime: '08:00', title: 'Delhi to Haridwar by train', description: 'Illustrative morning train; verify live trains on IRCTC.', category: 'transport', durationMin: 300, estCost: 1800, lat: 28.6139, lng: 77.209, isLocked: false, sortOrder: 0, source: 'CURATED_DEMO' },
      { id: 'a1000000-0000-4000-8000-000000000002', timeSlot: 'afternoon', startTime: '14:00', title: 'Walk Tapovan and Laxman Jhula', description: 'Settle in, cross the suspension bridge and find a riverside cafe.', category: 'culture', durationMin: 120, estCost: 500, lat: 30.1268, lng: 78.3264, isLocked: false, sortOrder: 1, source: 'CURATED_DEMO' },
      { id: 'a1000000-0000-4000-8000-000000000003', timeSlot: 'evening', startTime: '18:00', title: 'Parmarth Niketan', description: 'Evening Ganga aarti and yoga programmes.', category: 'religious', durationMin: 90, estCost: 0, lat: 30.108, lng: 78.293, isLocked: false, sortOrder: 2, source: 'CURATED_DEMO' }
    ]
  },
  {
    id: 'd1000000-0000-4000-8000-000000000002',
    dayNumber: 2,
    date: '__D2__',
    title: 'Sunrise ridge and a waterfall walk',
    notes: 'Carry a light jacket for the early drive; the temple is exposed.',
    estimatedCost: 2300,
    activities: [
      { id: 'a1000000-0000-4000-8000-000000000004', timeSlot: 'morning', startTime: '05:30', title: 'Kunjapuri Temple sunrise', description: 'A hilltop sunrise temple with Himalayan views.', category: 'religious', durationMin: 180, estCost: 1200, lat: 30.192, lng: 78.365, isLocked: false, sortOrder: 0, source: 'CURATED_DEMO' },
      { id: 'a1000000-0000-4000-8000-000000000005', timeSlot: 'afternoon', startTime: '12:30', title: 'Riverside lunch in Tapovan', description: 'A slow vegetarian lunch. Menu prices are indicative.', category: 'food', durationMin: 75, estCost: 800, lat: 30.0869, lng: 78.2676, isLocked: false, sortOrder: 1, source: 'CURATED_DEMO' },
      { id: 'a1000000-0000-4000-8000-000000000006', timeSlot: 'evening', startTime: '15:30', title: 'Neer Garh Waterfall', description: 'A short forest walk to a cascade above Rishikesh.', category: 'adventure', durationMin: 150, estCost: 300, lat: 30.105, lng: 78.334, isLocked: false, sortOrder: 2, source: 'CURATED_DEMO' }
    ]
  },
  {
    id: 'd1000000-0000-4000-8000-000000000003',
    dayNumber: 3,
    date: '__D3__',
    title: 'Raft, dry off, head home',
    notes: 'Rafting operators close during high monsoon water. Keep a buffer.',
    estimatedCost: 4200,
    activities: [
      { id: 'a1000000-0000-4000-8000-000000000007', timeSlot: 'morning', startTime: '07:00', title: 'Grade III rafting run (weather permitting)', description: 'A licensed operator with safety kayak. Confirm inclusions and cancellation policy locally.', category: 'adventure', durationMin: 180, estCost: 2400, lat: 30.126, lng: 78.34, isLocked: false, sortOrder: 0, source: 'CURATED_DEMO' },
      { id: 'a1000000-0000-4000-8000-000000000008', timeSlot: 'afternoon', startTime: '13:30', title: 'Return to Delhi', description: 'Afternoon transfer to Haridwar station. Verify live schedules before booking.', category: 'transport', durationMin: 300, estCost: 1800, lat: 28.6139, lng: 77.209, isLocked: false, sortOrder: 1, source: 'CURATED_DEMO' }
    ]
  }
], null, 2);

const DEMO_PLAN_SQL = `replace(replace(replace($plan$${DEMO_PLAN_JSON}$plan$,
       '__D1__', (SELECT (now() + interval '18 days')::date)::text),
       '__D2__', (SELECT (now() + interval '19 days')::date)::text),
       '__D3__', (SELECT (now() + interval '20 days')::date)::text)::jsonb`;

const sql = `-- TripWeaver India — database schema (Supabase / Postgres)
-- Generated by: node scripts/generate-seed.mjs  (npm run seed:sql)
-- Apply in the Supabase SQL Editor. Never expose the service-role key in the browser.
--
-- Table count: 38 named tables + support indexes/policies.
-- Row-level security (RLS) is enabled on every user-data table. Content tables
-- are publicly readable. The backend uses the service-role key server-side only.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ---------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Content / reference tables (publicly readable)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS states (
  id TEXT PRIMARY KEY,                -- 'rajasthan', 'uttar-pradesh'
  name TEXT NOT NULL,
  region TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  state_id TEXT REFERENCES states(id) ON DELETE SET NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,                -- 'mountains', 'beaches', 'heritage'…
  name TEXT NOT NULL,
  icon TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS destinations (
  id TEXT PRIMARY KEY,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  state_id TEXT REFERENCES states(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  state_name TEXT,
  region TEXT,
  tagline TEXT,
  overview TEXT,
  categories TEXT[],
  best_time TEXT,
  recommended_days INTEGER[],
  daily_budget JSONB,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  hero_image TEXT,
  hero_image_credit JSONB,
  featured BOOLEAN NOT NULL DEFAULT false,
  trending BOOLEAN NOT NULL DEFAULT false,
  weekend BOOLEAN NOT NULL DEFAULT false,
  budget_friendly BOOLEAN NOT NULL DEFAULT false,
  offbeat BOOLEAN NOT NULL DEFAULT false,
  data_status TEXT NOT NULL DEFAULT 'CURATED',
  editorial_updated DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attractions (
  id TEXT PRIMARY KEY,
  destination_id TEXT REFERENCES destinations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  description TEXT,
  entry_fee TEXT,
  entry_note TEXT,
  timings TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  hidden BOOLEAN NOT NULL DEFAULT false,
  source_url TEXT,
  image TEXT,
  image_credit JSONB,
  data_status TEXT NOT NULL DEFAULT 'CURATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hotels (
  id TEXT PRIMARY KEY,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  destination_name TEXT,
  name TEXT NOT NULL,
  type TEXT,
  description TEXT,
  price_from INTEGER,
  price_note TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  amenities TEXT[],
  rating INTEGER,
  review_count INTEGER NOT NULL DEFAULT 0,
  address_area TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  images TEXT[],
  image_credits JSONB[],
  nearby_attractions TEXT[],
  data_status TEXT NOT NULL DEFAULT 'DEMO',
  booking_partner_ids TEXT[],
  check_in TIME,
  check_out TIME,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  destination_name TEXT,
  name TEXT NOT NULL,
  cuisine TEXT,
  specialty TEXT,
  description TEXT,
  type TEXT,
  price_band TEXT,
  rating INTEGER,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  data_status TEXT NOT NULL DEFAULT 'CURATED',
  source_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS food_items (
  id TEXT PRIMARY KEY,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  destination_name TEXT,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT,
  where_found TEXT,
  restaurants TEXT[],
  image TEXT,
  image_credit JSONB,
  data_status TEXT NOT NULL DEFAULT 'CURATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  destination_name TEXT,
  name TEXT NOT NULL,
  category TEXT,
  description TEXT,
  duration TEXT,
  price_from INTEGER,
  image TEXT,
  booking_partner_id TEXT,
  data_status TEXT NOT NULL DEFAULT 'CURATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS festivals (
  id TEXT PRIMARY KEY,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT,
  month INTEGER CHECK (month IS NULL OR (month >= 1 AND month <= 12)),
  date DATE,
  date_status TEXT,
  window_label TEXT,
  scope TEXT,
  description TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS packing_templates (
  id TEXT PRIMARY KEY,                -- 'essential', 'mountains', 'beaches'…
  season TEXT,
  trip_type TEXT,
  labels TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS booking_partners (
  id TEXT PRIMARY KEY,                -- 'irctc', 'booking', 'viator'…
  name TEXT NOT NULL,
  category TEXT,
  note TEXT,
  prefill BOOLEAN NOT NULL DEFAULT false,
  supported_params TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transport_corridors (
  id TEXT PRIMARY KEY,
  origin_city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  destination_city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  mode TEXT,                          -- train | flight | bus | cab | self-drive
  provider TEXT,
  data_status TEXT NOT NULL DEFAULT 'ESTIMATED',
  base_fare INTEGER,
  duration_min INTEGER,
  transfers INTEGER NOT NULL DEFAULT 0,
  comfort TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rail_corridors (
  id TEXT PRIMARY KEY,
  origin_city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  destination_city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  train_category TEXT,
  estimated_duration_min INTEGER,
  data_status TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Identity / profiles (Supabase owns credentials in auth.users)
-- ---------------------------------------------------------------------------

-- The profile id is the Supabase auth.users id. We deliberately do not declare
-- a FK here so the deterministic demo seed can run before auth users exist.
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Mirror every new Supabase Auth user into a public profile row.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url',
    'user'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(users.full_name, EXCLUDED.full_name),
    avatar_url = COALESCE(users.avatar_url, EXCLUDED.avatar_url);
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  preferred_transport TEXT,
  preferred_accommodation TEXT,
  budget_level TEXT,
  travel_pace TEXT,
  interests TEXT[],
  dietary TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  defaults BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

-- ---------------------------------------------------------------------------
-- Trips / itineraries
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS itineraries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  destination_name TEXT,
  origin_city TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  travellers INTEGER NOT NULL DEFAULT 1 CHECK (travellers >= 1 AND travellers <= 50),
  budget INTEGER,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'planning',
  cover_image TEXT,
  data_source TEXT NOT NULL DEFAULT 'USER',
  notes TEXT,
  share_token TEXT UNIQUE,
  is_public BOOLEAN NOT NULL DEFAULT false,
  share_url TEXT,
  activity_count INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  plan JSONB,                         -- normalized AI / rule plan snapshot
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT itineraries_end_after_start CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS itinerary_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  itinerary_id UUID NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number >= 1),
  date DATE NOT NULL,
  title TEXT,
  notes TEXT,
  estimated_cost INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (itinerary_id, day_number)
);

CREATE TABLE IF NOT EXISTS itinerary_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id UUID NOT NULL REFERENCES itinerary_days(id) ON DELETE CASCADE,
  time_slot TEXT,
  start_time TIME,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT,
  duration_min INTEGER CHECK (duration_min >= 10 AND duration_min <= 720),
  est_cost INTEGER CHECK (est_cost >= 0),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trip_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  itinerary_id UUID REFERENCES itineraries(id) ON DELETE SET NULL,
  category TEXT,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  expense_date DATE,
  kind TEXT NOT NULL DEFAULT 'actual' CHECK (kind IN ('actual', 'estimated')),
  paid_by UUID REFERENCES users(id) ON DELETE SET NULL,
  split_with UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trip_travellers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  itinerary_id UUID NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  age INTEGER,
  type TEXT NOT NULL DEFAULT 'adult',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Saved items
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS saved_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  travel_date DATE,
  priority TEXT NOT NULL DEFAULT 'balanced',
  mode TEXT,
  fare NUMERIC(12, 2),
  duration_min INTEGER,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saved_destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id TEXT REFERENCES destinations(id) ON DELETE CASCADE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, destination_id)
);

CREATE TABLE IF NOT EXISTS saved_hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hotel_id TEXT REFERENCES hotels(id) ON DELETE CASCADE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, hotel_id)
);

-- ---------------------------------------------------------------------------
-- External booking records (never a payment system)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  partner_id TEXT,
  partner_name TEXT,
  entity_type TEXT NOT NULL DEFAULT 'package',
  title TEXT NOT NULL,
  amount NUMERIC(12, 2),
  currency TEXT NOT NULL DEFAULT 'INR',
  travel_date DATE,
  external_ref TEXT,
  status TEXT NOT NULL DEFAULT 'EXTERNAL_CONFIRMED',
  verified_by_tripweaver BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS booking_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  partner_id TEXT,
  partner_name TEXT,
  category TEXT,
  entity_type TEXT,
  entity_id TEXT,
  destination TEXT,
  checkin DATE,
  checkout DATE,
  target_url TEXT,
  params JSONB,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Groups
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS travel_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  start_date DATE,
  end_date DATE,
  invite_code TEXT UNIQUE NOT NULL,
  cover_image TEXT,
  description TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'planning',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT groups_end_after_start CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES travel_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member', 'admin')),
  status TEXT NOT NULL DEFAULT 'active',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES travel_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_type TEXT NOT NULL,
  option_id TEXT NOT NULL,
  option_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id, option_type)
);

CREATE TABLE IF NOT EXISTS group_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES travel_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  category TEXT,
  split_with UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Packing
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS packing_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  itinerary_id UUID REFERENCES itineraries(id) ON DELETE SET NULL,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  days INTEGER,
  season TEXT,
  trip_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS packing_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id UUID NOT NULL REFERENCES packing_lists(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  category TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 99),
  is_packed BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Community / content contributed by users
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  destination_name TEXT,
  author_name TEXT,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  body TEXT NOT NULL,
  trip_type TEXT,
  visit_date DATE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  helpful_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS review_helpful (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (review_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Journal
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS travel_journal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  itinerary_id UUID REFERENCES itineraries(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  entry_date DATE,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Price watchlist (architecture only — no live monitoring feed)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS price_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  label TEXT,
  target_price NUMERIC(12, 2) NOT NULL CHECK (target_price > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'MONITORING_UNAVAILABLE',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Operational audit
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS route_searches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  origin TEXT,
  destination TEXT,
  travel_date DATE,
  priority TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_itineraries_user_id ON itineraries(user_id);
CREATE INDEX IF NOT EXISTS idx_itineraries_share_token ON itineraries(share_token);
CREATE INDEX IF NOT EXISTS idx_itinerary_days_itinerary_id ON itinerary_days(itinerary_id);
CREATE INDEX IF NOT EXISTS idx_itinerary_activities_day_id ON itinerary_activities(day_id);
CREATE INDEX IF NOT EXISTS idx_trip_expenses_user_id ON trip_expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_expenses_itinerary_id ON trip_expenses(itinerary_id);
CREATE INDEX IF NOT EXISTS idx_saved_destinations_user_id ON saved_destinations(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_hotels_user_id ON saved_hotels(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_routes_user_id ON saved_routes(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_booking_redirects_user_id ON booking_redirects(user_id);
CREATE INDEX IF NOT EXISTS idx_travel_groups_owner_id ON travel_groups(owner_id);
CREATE INDEX IF NOT EXISTS idx_travel_groups_invite_code ON travel_groups(invite_code);
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_votes_group_id ON group_votes(group_id);
CREATE INDEX IF NOT EXISTS idx_group_expenses_group_id ON group_expenses(group_id);
CREATE INDEX IF NOT EXISTS idx_packing_lists_user_id ON packing_lists(user_id);
CREATE INDEX IF NOT EXISTS idx_packing_items_list_id ON packing_items(list_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_destination_id ON reviews(destination_id);
CREATE INDEX IF NOT EXISTS idx_travel_journal_user_id ON travel_journal(user_id);
CREATE INDEX IF NOT EXISTS idx_price_alerts_user_id ON price_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_route_searches_user_id ON route_searches(user_id);
CREATE INDEX IF NOT EXISTS idx_attractions_destination_id ON attractions(destination_id);
CREATE INDEX IF NOT EXISTS idx_hotels_destination_id ON hotels(destination_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_destination_id ON restaurants(destination_id);
CREATE INDEX IF NOT EXISTS idx_activities_destination_id ON activities(destination_id);
CREATE INDEX IF NOT EXISTS idx_food_items_destination_id ON food_items(destination_id);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE itineraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE itinerary_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_travellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE travel_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE packing_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE packing_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_helpful ENABLE ROW LEVEL SECURITY;
ALTER TABLE travel_journal ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_searches ENABLE ROW LEVEL SECURITY;

-- Content tables are publicly readable; writes are service-role only.
ALTER TABLE states ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE attractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE festivals ENABLE ROW LEVEL SECURITY;
ALTER TABLE packing_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_corridors ENABLE ROW LEVEL SECURITY;
ALTER TABLE rail_corridors ENABLE ROW LEVEL SECURITY;

-- Helpers used inside RLS policies. SECURITY DEFINER prevents infinite policy
-- recursion (e.g. travel_groups -> group_members -> travel_groups).
CREATE OR REPLACE FUNCTION public.is_group_member(target_group UUID, target_user UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members gm
    WHERE gm.group_id = target_group AND gm.user_id = target_user
  );
$fn$;

CREATE OR REPLACE FUNCTION public.is_group_owner(target_group UUID, target_user UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.travel_groups tg
    WHERE tg.id = target_group AND tg.owner_id = target_user
  );
$fn$;

CREATE OR REPLACE FUNCTION public.shares_group_with(target_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members mine
    JOIN public.group_members theirs ON theirs.group_id = mine.group_id
    WHERE mine.user_id = auth.uid() AND theirs.user_id = target_user
  );
$fn$;

-- Drop this schema's policies first so re-running the file is safe.
DO $policy_reset$
DECLARE policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname IN (
        'Users read own profile', 'Users update own profile', 'Users read co-members',
        'Service role manages users', 'Users read own preferences', 'Users manage own preferences',
        'Users read own itineraries', 'Users manage own itineraries', 'Public read shared itineraries',
        'Users read own itinerary days', 'Users manage own itinerary days',
        'Users read own itinerary activities', 'Users manage own itinerary activities',
        'Users read own expenses', 'Users manage own expenses',
        'Users read own trip travellers', 'Users manage own trip travellers',
        'Users read own saved items', 'Users manage own saved routes',
        'Users read own saved destinations', 'Users manage own saved destinations',
        'Users read own saved hotels', 'Users manage own saved hotels',
        'Users read own bookings', 'Users manage own bookings',
        'Users read own redirects', 'Users manage own redirects',
        'Group members read own groups', 'Owners manage own groups',
        'Group members read membership', 'Users join groups', 'Users leave groups',
        'Members read group votes', 'Members manage group votes',
        'Members read group expenses', 'Members manage group expenses',
        'Users read own packing lists', 'Users manage own packing lists',
        'Users read own packing items', 'Users manage own packing items',
        'Users read own notifications', 'Users manage own notifications',
        'Users read own reviews', 'Users manage own reviews', 'Public read published reviews',
        'Users manage review helpfulness', 'Public read review helpfulness',
        'Users read own journal', 'Users manage own journal',
        'Users read own price alerts', 'Users manage own price alerts',
        'Users read own route searches', 'Users manage own route searches',
        'Public read content'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_row.policyname, policy_row.tablename);
  END LOOP;
END;
$policy_reset$;

-- User-data policies
CREATE POLICY "Users read own profile" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users read co-members" ON users FOR SELECT USING (public.shares_group_with(id));
CREATE POLICY "Service role manages users" ON users FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Users read own preferences" ON user_preferences FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own preferences" ON user_preferences FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users read own itineraries" ON itineraries FOR SELECT USING (auth.uid() = user_id OR is_public);
CREATE POLICY "Users manage own itineraries" ON itineraries FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public read shared itineraries" ON itineraries FOR SELECT USING (is_public);

CREATE POLICY "Users read own itinerary days" ON itinerary_days FOR SELECT USING (
  EXISTS (SELECT 1 FROM itineraries i WHERE i.id = itinerary_id AND (i.user_id = auth.uid() OR i.is_public))
);
CREATE POLICY "Users manage own itinerary days" ON itinerary_days FOR ALL USING (
  EXISTS (SELECT 1 FROM itineraries i WHERE i.id = itinerary_id AND i.user_id = auth.uid())
);

CREATE POLICY "Users read own itinerary activities" ON itinerary_activities FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM itinerary_days d JOIN itineraries i ON i.id = d.itinerary_id
    WHERE d.id = day_id AND (i.user_id = auth.uid() OR i.is_public)
  )
);
CREATE POLICY "Users manage own itinerary activities" ON itinerary_activities FOR ALL USING (
  EXISTS (
    SELECT 1 FROM itinerary_days d JOIN itineraries i ON i.id = d.itinerary_id
    WHERE d.id = day_id AND i.user_id = auth.uid()
  )
);

CREATE POLICY "Users read own expenses" ON trip_expenses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own expenses" ON trip_expenses FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users read own trip travellers" ON trip_travellers FOR SELECT USING (
  EXISTS (SELECT 1 FROM itineraries i WHERE i.id = itinerary_id AND (i.user_id = auth.uid() OR i.is_public))
);
CREATE POLICY "Users manage own trip travellers" ON trip_travellers FOR ALL USING (
  EXISTS (SELECT 1 FROM itineraries i WHERE i.id = itinerary_id AND i.user_id = auth.uid())
);

CREATE POLICY "Users read own saved items" ON saved_routes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own saved routes" ON saved_routes FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own saved destinations" ON saved_destinations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own saved destinations" ON saved_destinations FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own saved hotels" ON saved_hotels FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own saved hotels" ON saved_hotels FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users read own bookings" ON bookings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own bookings" ON bookings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own redirects" ON booking_redirects FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own redirects" ON booking_redirects FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Group members read own groups" ON travel_groups FOR SELECT USING (
  auth.uid() = owner_id OR public.is_group_member(id)
);
CREATE POLICY "Owners manage own groups" ON travel_groups FOR ALL USING (auth.uid() = owner_id);
CREATE POLICY "Group members read membership" ON group_members FOR SELECT USING (
  user_id = auth.uid() OR public.is_group_member(group_id)
);
CREATE POLICY "Users join groups" ON group_members FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users leave groups" ON group_members FOR DELETE USING (
  user_id = auth.uid() OR public.is_group_owner(group_id)
);
CREATE POLICY "Members read group votes" ON group_votes FOR SELECT USING (public.is_group_member(group_id));
CREATE POLICY "Members manage group votes" ON group_votes FOR ALL USING (
  user_id = auth.uid() OR public.is_group_owner(group_id)
) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Members read group expenses" ON group_expenses FOR SELECT USING (public.is_group_member(group_id));
CREATE POLICY "Members manage group expenses" ON group_expenses FOR ALL USING (
  user_id = auth.uid() OR public.is_group_owner(group_id)
) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users read own packing lists" ON packing_lists FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own packing lists" ON packing_lists FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own packing items" ON packing_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM packing_lists pl WHERE pl.id = list_id AND pl.user_id = auth.uid())
);
CREATE POLICY "Users manage own packing items" ON packing_items FOR ALL USING (
  EXISTS (SELECT 1 FROM packing_lists pl WHERE pl.id = list_id AND pl.user_id = auth.uid())
);

CREATE POLICY "Users read own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own notifications" ON notifications FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own reviews" ON reviews FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own reviews" ON reviews FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public read published reviews" ON reviews FOR SELECT USING (status = 'published');
CREATE POLICY "Users manage review helpfulness" ON review_helpful FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Public read review helpfulness" ON review_helpful FOR SELECT USING (true);
CREATE POLICY "Users read own journal" ON travel_journal FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own journal" ON travel_journal FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own price alerts" ON price_alerts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own price alerts" ON price_alerts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own route searches" ON route_searches FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Users manage own route searches" ON route_searches FOR ALL USING (auth.uid() = user_id);

-- Content read policies (publicly readable)
CREATE POLICY "Public read content" ON states FOR SELECT USING (true);
CREATE POLICY "Public read content" ON cities FOR SELECT USING (true);
CREATE POLICY "Public read content" ON categories FOR SELECT USING (true);
CREATE POLICY "Public read content" ON destinations FOR SELECT USING (true);
CREATE POLICY "Public read content" ON attractions FOR SELECT USING (true);
CREATE POLICY "Public read content" ON hotels FOR SELECT USING (true);
CREATE POLICY "Public read content" ON restaurants FOR SELECT USING (true);
CREATE POLICY "Public read content" ON food_items FOR SELECT USING (true);
CREATE POLICY "Public read content" ON activities FOR SELECT USING (true);
CREATE POLICY "Public read content" ON festivals FOR SELECT USING (true);
CREATE POLICY "Public read content" ON packing_templates FOR SELECT USING (true);
CREATE POLICY "Public read content" ON booking_partners FOR SELECT USING (true);
CREATE POLICY "Public read content" ON transport_corridors FOR SELECT USING (true);
CREATE POLICY "Public read content" ON rail_corridors FOR SELECT USING (true);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

-- Only tables with an updated_at column get a trigger.
${UPDATED_AT_TRIGGERS}

-- ---------------------------------------------------------------------------
-- Seed data (deterministic IDs mirror backend/demo-store.js)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  -- Users (profiles). In demo mode these are local accounts; in Supabase mode
  -- the auth trigger mirrors auth.users. Seeded rows support local demo content.
  INSERT INTO users (id, email, full_name, role) VALUES
    ('11111111-1111-4111-8111-111111111111', 'demo@tripweaver.in', 'Demo Traveller', 'user'),
    ('22222222-2222-4222-8222-222222222222', 'admin@tripweaver.in', 'TripWeaver Admin', 'admin'),
    ('33333333-3333-4333-8333-333333333333', 'ananya@example.com', 'Ananya Rao', 'user')
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role;

  -- Content: states
  INSERT INTO states (id, name, region) VALUES
    ('rajasthan', 'Rajasthan', 'Northwest'),
    ('uttar-pradesh', 'Uttar Pradesh', 'North'),
    ('uttarakhand', 'Uttarakhand', 'North'),
    ('goa', 'Goa', 'West'),
    ('kerala', 'Kerala', 'South'),
    ('ladakh', 'Ladakh', 'North'),
    ('west-bengal', 'West Bengal', 'East'),
    ('gujarat', 'Gujarat', 'West'),
    ('assam', 'Assam', 'Northeast'),
    ('nagaland', 'Nagaland', 'Northeast')
  ON CONFLICT (id) DO NOTHING;

  -- Content: cities
  INSERT INTO cities (id, name, state_id, lat, lng) VALUES
    ('delhi', 'Delhi', 'uttar-pradesh', 28.6139, 77.2090),
    ('mumbai', 'Mumbai', NULL, 19.0760, 72.8777),
    ('bengaluru', 'Bengaluru', NULL, 12.9716, 77.5946),
    ('jaipur', 'Jaipur', 'rajasthan', 26.9124, 75.7873),
    ('rishikesh', 'Rishikesh', 'uttarakhand', 30.0869, 78.2676),
    ('goa', 'Goa (Panaji)', 'goa', 15.4909, 73.8278),
    ('agra', 'Agra', 'uttar-pradesh', 27.1767, 78.0081),
    ('udaipur', 'Udaipur', 'rajasthan', 24.5854, 73.7125),
    ('jaisalmer', 'Jaisalmer', 'rajasthan', 26.9157, 70.9083),
    ('varanasi', 'Varanasi', 'uttar-pradesh', 25.3176, 82.9739),
    ('leh', 'Leh', 'ladakh', 34.1526, 77.5770),
    ('ahmedabad', 'Ahmedabad', 'gujarat', 23.0225, 72.5714),
    ('guwahati', 'Guwahati', 'assam', 26.1445, 91.7362),
    ('kochi', 'Kochi', 'kerala', 9.9312, 76.2673),
    ('kolkata', 'Kolkata', 'west-bengal', 22.5726, 88.3639),
    ('kohima', 'Kohima', 'nagaland', 25.6751, 94.1109),
    ('haridwar', 'Haridwar', 'uttar-pradesh', 29.9457, 78.1642),
    ('bhuj', 'Bhuj', 'gujarat', 23.2430, 69.6685),
    ('pushkar', 'Pushkar', 'rajasthan', 26.2923, 74.5543)
  ON CONFLICT (id) DO NOTHING;

  -- Categories
  INSERT INTO categories (id, name, icon, description) VALUES
    ('mountains', 'Mountains', 'mountain-snow', 'Himalayan passes, hill towns and cool tea country.'),
    ('beaches', 'Beaches', 'waves', 'Coastlines from Goa to the Andamans.'),
    ('historical', 'History & Heritage', 'landmark', 'Forts, palaces, temples and UNESCO sites.'),
    ('religious', 'Sacred India', 'sparkles', 'Temples, ghats, monasteries and pilgrim trails.'),
    ('adventure', 'Adventure', 'tent-tree', 'Trek, raft, dive, ride and camp.'),
    ('wildlife', 'Wildlife', 'paw-print', 'Tiger reserves, bird sanctuaries and safaris.'),
    ('waterfalls', 'Waterfalls', 'droplets', 'Monsoon cascades and hidden swimming holes.'),
    ('cultural', 'Culture & Crafts', 'palette', 'Living traditions, music, art and craft clusters.'),
    ('food', 'Food Trails', 'utensils', 'Regional kitchens, street food and spice markets.'),
    ('weekend', 'Weekend Escapes', 'luggage', 'Short, easy breaks from the big cities.'),
    ('hidden-gems', 'Hidden Gems', 'gem', 'Quiet places that deserve a detour.'),
    ('offbeat', 'Offbeat India', 'compass', 'Less-travelled roads and community stays.')
  ON CONFLICT (id) DO NOTHING;

  -- Destinations (seed subset mirroring demo content)
  INSERT INTO destinations (
    id, city_id, state_id, name, state_name, region, tagline, overview,
    categories, best_time, recommended_days, daily_budget, lat, lng, hero_image,
    featured, trending, weekend, data_status
  ) VALUES
    ('rishikesh', 'rishikesh', 'uttarakhand', 'Rishikesh', 'Uttarakhand', 'North',
     'Yoga capital on the Ganges', 'Ganga aarti, ashrams, rafting and Himalayan foothills.',
     ARRAY['religious', 'adventure', 'weekend'], 'October–March', ARRAY[2, 3],
     '{"budget": 2200, "mid": 4400, "comfort": 8500}', 30.0869, 78.2676,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Trayambakeshwar_Temple_VK.jpg/1920px-Trayambakeshwar_Temple_VK.jpg',
     true, false, true, 'CURATED'),
    ('jaipur', 'jaipur', 'rajasthan', 'Jaipur', 'Rajasthan', 'Northwest',
     'Pink city, blue hour and a fort for every mood', 'Amber, Nahargarh, bazaars and haveli courtyards.',
     ARRAY['historical', 'cultural', 'food', 'weekend'], 'October–March', ARRAY[3, 4],
     '{"budget": 2500, "mid": 5200, "comfort": 14000}', 26.9124, 75.7873,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg/1920px-East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg',
     true, true, true, 'CURATED'),
    ('agra', 'agra', 'uttar-pradesh', 'Agra', 'Uttar Pradesh', 'North',
     'Taj Mahal and Mughal grandeur', 'The Taj, Agra Fort and the old city bazaars.',
     ARRAY['historical', 'religious', 'weekend'], 'October–March', ARRAY[1, 2],
     '{"budget": 1800, "mid": 3600, "comfort": 7000}', 27.1767, 78.0081,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Taj_Mahal%2C_Agra%2C_India.jpg/1920px-Taj_Mahal%2C_Agra%2C_India.jpg',
     true, false, true, 'CURATED'),
    ('udaipur', 'udaipur', 'rajasthan', 'Udaipur', 'Rajasthan', 'Northwest',
     'City of lakes and palace courtyards', 'Lake Pichola, City Palace and Mewari thali.',
     ARRAY['historical', 'cultural', 'food', 'weekend'], 'September–March', ARRAY[2, 3],
     '{"budget": 2400, "mid": 4800, "comfort": 12000}', 24.5854, 73.7125,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Evening_view%2C_City_Palace%2C_Udaipur.jpg/1920px-Evening_view%2C_City_Palace%2C_Udaipur.jpg',
     false, true, true, 'CURATED'),
    ('goa', 'goa', 'goa', 'Goa', 'Goa', 'West',
     'Sun, sand and susegad', 'North and South Goa beaches, Portuguese heritage and a slower coastal rhythm.',
     ARRAY['beaches', 'food', 'cultural', 'weekend'], 'November–February', ARRAY[3, 5],
     '{"budget": 3000, "mid": 6500, "comfort": 16000}', 15.2993, 74.124,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/1_Beach%2C_Goa_India%2C_March_2013.jpg/1920px-1_Beach%2C_Goa_India%2C_March_2013.jpg',
     true, true, false, 'CURATED')
  ON CONFLICT (id) DO NOTHING;

  -- Hotels (demonstration stay styles only)
  INSERT INTO hotels (id, destination_id, destination_name, name, type, description, price_from, price_note, amenities, lat, lng, images, data_status, booking_partner_ids) VALUES
    ('hotel-goa-1', 'goa', 'Goa', 'Goa Coastal House', 'Boutique resort',
     'A breezy coastal address with simple rooms and an outdoor pool. Demonstration stay style; not a live listing.',
     7000, 'Indicative demo rate per night; verify live availability with a partner.',
     ARRAY['Breakfast', 'Wi-Fi', 'Pool', 'Beach access', 'Restaurant'],
     15.4789, 73.8178,
     ARRAY['https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/1_Beach%2C_Goa_India%2C_March_2013.jpg/1920px-1_Beach%2C_Goa_India%2C_March_2013.jpg'],
     'DEMO', ARRAY['booking', 'goibibo'])
  ON CONFLICT (id) DO NOTHING;

  -- Itinerary: "Long weekend in Rishikesh" (seeded demo trip)
  INSERT INTO itineraries (
    id, user_id, title, destination_id, destination_name, origin_city,
    start_date, end_date, travellers, budget, currency, status, cover_image,
    data_source, notes, is_public, activity_count, plan
  ) VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
     '11111111-1111-4111-8111-111111111111',
     'Long weekend in Rishikesh', 'rishikesh', 'Rishikesh', 'delhi',
     (SELECT (now() + interval '18 days')::date),
     (SELECT (now() + interval '20 days')::date),
     2, 26000, 'INR', 'planning',
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Trayambakeshwar_Temple_VK.jpg/1920px-Trayambakeshwar_Temple_VK.jpg',
     'RULE_BASED',
     'Demonstration itinerary seeded for the demo account. Rafting slot is weather-dependent.',
     false, 8, ${DEMO_PLAN_SQL})
  ON CONFLICT (id) DO NOTHING;

  -- Itinerary days
  INSERT INTO itinerary_days (id, itinerary_id, day_number, date, title, notes, estimated_cost, sort_order) VALUES
    ('6bc0464f-228a-4813-93d9-4e1dfffe9944', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1,
     (SELECT (now() + interval '18 days')::date), 'Arrive, slow down, aarti at dusk',
     'Take the early train to Haridwar and a shared auto to Rishikesh.', 3800, 0),
    ('9540b8f8-e61a-40f4-9943-e0eec5eb15e1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2,
     (SELECT (now() + interval '19 days')::date), 'Sunrise ridge and a waterfall walk',
     'Carry a light jacket for the early drive; the temple is exposed.', 4600, 1),
    ('d25cc8e3-9b20-48e2-8720-d534e32faddf', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 3,
     (SELECT (now() + interval '20 days')::date), 'Raft, dry off, head home',
     'Rafting operators close during high monsoon water. Keep a buffer.', 5200, 2)
  ON CONFLICT (id) DO NOTHING;

  -- Itinerary activities (subset)
  INSERT INTO itinerary_activities (id, day_id, time_slot, start_time, title, description, category, duration_min, est_cost, sort_order, source) VALUES
    ('a6ef942b-7427-4b97-a488-3d3c3cf458e7', '6bc0464f-228a-4813-93d9-4e1dfffe9944', 'morning', '08:00',
     'Delhi to Haridwar by train', 'Illustrative morning train; verify live trains on IRCTC.',
     'transport', 300, 1800, 0, 'CURATED_DEMO'),
    ('49dcf07e-55e7-4116-9b5f-791c81f9ae9e', '6bc0464f-228a-4813-93d9-4e1dfffe9944', 'afternoon', '14:00',
     'Walk Tapovan and Laxman Jhula', 'Settle in, cross the suspension bridge and find a riverside café.',
     'culture', 120, 500, 1, 'CURATED_DEMO'),
    ('7f473853-4c6a-448b-94af-0d8b8c37ac46', '6bc0464f-228a-4813-93d9-4e1dfffe9944', 'evening', '18:00',
     'Parmarth Niketan', 'Evening Ganga aarti and yoga programmes.', 'religious', 90, 0, 2, 'CURATED_DEMO')
  ON CONFLICT (id) DO NOTHING;

  -- Expenses
  INSERT INTO trip_expenses (id, user_id, itinerary_id, category, description, amount, expense_date, kind) VALUES
    ('e1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
     'train', 'Delhi–Haridwar return (estimated)', 3600,
     (SELECT (now() + interval '18 days')::date), 'estimated'),
    ('e1000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
     'accommodation', 'Riverside guesthouse, 2 nights', 7000,
     (SELECT (now() + interval '18 days')::date), 'estimated')
  ON CONFLICT (id) DO NOTHING;

  -- Groups
  INSERT INTO travel_groups (id, owner_id, name, destination_id, start_date, end_date, invite_code, cover_image, description) VALUES
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
     '11111111-1111-4111-8111-111111111111',
     'Rajasthan February Escape', 'jaipur',
     (SELECT (now() + interval '35 days')::date),
     (SELECT (now() + interval '38 days')::date),
     'WANDER7',
     (SELECT hero_image FROM destinations WHERE id = 'jaipur'),
     'A four-day vote-driven trip: Jaipur base, one fort day, one food day.')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO group_members (group_id, user_id, role) VALUES
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 'owner'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '33333333-3333-4333-8333-333333333333', 'member')
  ON CONFLICT DO NOTHING;

  INSERT INTO group_votes (group_id, user_id, option_type, option_id, option_label) VALUES
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 'destination', 'jaipur', 'Jaipur'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '33333333-3333-4333-8333-333333333333', 'destination', 'udaipur', 'Udaipur'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 'transport', 'train', 'Train')
  ON CONFLICT DO NOTHING;

  INSERT INTO group_expenses (id, group_id, user_id, description, amount, split_with) VALUES
    ('e2000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111',
     'Group deposit for heritage stay', 6000,
     ARRAY['11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333']::uuid[])
  ON CONFLICT (id) DO NOTHING;

  -- Packing list + items
  INSERT INTO packing_lists (id, user_id, itinerary_id, name) VALUES
    ('35e2a095-752b-4b75-99ac-d52b2089f064', '11111111-1111-4111-8111-111111111111',
     'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Rishikesh weekend kit')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO packing_items (id, list_id, label, category, quantity, is_packed, sort_order) VALUES
    ('f0000000-0000-4000-8000-000000000001', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Photo ID', 'documents', 1, true, 0),
    ('f0000000-0000-4000-8000-000000000002', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Reusable bottle', 'essentials', 1, true, 1),
    ('f0000000-0000-4000-8000-000000000003', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Light rain jacket', 'clothing', 1, false, 2),
    ('f0000000-0000-4000-8000-000000000004', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Trekking shoes', 'clothing', 1, false, 3),
    ('f0000000-0000-4000-8000-000000000005', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Power bank', 'electronics', 1, false, 4),
    ('f0000000-0000-4000-8000-000000000006', '35e2a095-752b-4b75-99ac-d52b2089f064', 'ORS sachets', 'health', 1, false, 5),
    ('f0000000-0000-4000-8000-000000000007', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Sunscreen', 'health', 1, false, 6),
    ('f0000000-0000-4000-8000-000000000008', '35e2a095-752b-4b75-99ac-d52b2089f064', 'Quick-dry towel', 'essentials', 1, false, 7)
  ON CONFLICT (id) DO NOTHING;

  -- Notifications
  INSERT INTO notifications (id, user_id, type, title, message, link, read_at) VALUES
    ('c18d5a66-515a-4d37-bf85-e2ffae3425ac', '11111111-1111-4111-8111-111111111111',
     'welcome', 'Welcome to TripWeaver India',
     'Your demo account is ready. Explore routes, build an itinerary, and use the group planner.',
     '#/explore', null),
    ('ca9d5b40-36c6-440b-b631-4e3df3b2e9e7', '11111111-1111-4111-8111-111111111111',
     'trip', 'Rishikesh trip coming up',
     'Your demonstration trip starts in 18 days. Review your packing list and budget.',
     '#/itineraries', null)
  ON CONFLICT (id) DO NOTHING;

  -- Travel journal
  INSERT INTO travel_journal (id, user_id, title, content, entry_date, image_url) VALUES
    ('6250363b-087c-4725-b6f2-a516d3132914', '11111111-1111-4111-8111-111111111111',
     'Why the train beats the flight to the hills',
     'The slow climb through the Doon valley is part of the trip. Next time I would book a berth in 3A and carry breakfast.',
     (SELECT (now() - interval '30 days')::date), null)
  ON CONFLICT (id) DO NOTHING;

  -- Price alert (watchlist only)
  INSERT INTO price_alerts (id, user_id, entity_type, entity_id, target_price, status, note) VALUES
    ('928e886a-acc9-45f3-9ea1-f6e0cfce2120', '11111111-1111-4111-8111-111111111111',
     'hotel', 'hotel-goa-1', 4000, 'MONITORING_UNAVAILABLE',
     'Watchlist only: no licensed live hotel price feed is configured.')
  ON CONFLICT (id) DO NOTHING;

  -- Saved destinations
  INSERT INTO saved_destinations (id, user_id, destination_id, note) VALUES
    ('dd90b19a-73ab-4b0e-97df-85fa4dee381f', '11111111-1111-4111-8111-111111111111', 'jaipur', 'For the next long weekend.')
  ON CONFLICT (id) DO NOTHING;

  -- Saved hotels
  INSERT INTO saved_hotels (id, user_id, hotel_id, note) VALUES
    ('8b4cc589-2eee-4463-8aad-d1c4a7776fc0', '11111111-1111-4111-8111-111111111111', 'hotel-goa-1', 'Beach base')
  ON CONFLICT (id) DO NOTHING;

  -- Booking partners
  INSERT INTO booking_partners (id, name, category, note, prefill, supported_params) VALUES
    ('irctc', 'IRCTC', 'train', 'Official Indian Railways ticketing partner.', false, ARRAY[]::text[]),
    ('makemytrip-flights', 'MakeMyTrip Flights', 'flight', 'Search live airline inventory on the partner site.', false, ARRAY[]::text[]),
    ('redbus', 'redBus', 'bus', 'Search live bus inventory on redBus.', false, ARRAY[]::text[]),
    ('ola', 'Ola', 'cab', 'Open the cab aggregator to check live availability and fares.', false, ARRAY[]::text[]),
    ('booking', 'Booking.com', 'hotel', 'Search results are opened on Booking.com.', true,
     ARRAY['destination', 'checkin', 'checkout', 'adults', 'children', 'rooms']),
    ('airbnb', 'Airbnb', 'hotel', 'Best-effort search link.', true, ARRAY['destination', 'checkin', 'checkout', 'adults']),
    ('viator', 'Viator', 'activity', 'Best-effort activity search.', true, ARRAY['destination']),
    ('google-maps', 'Google Maps Directions', 'maps', 'Opens driving directions for self-drive comparison.', true, ARRAY['origin', 'destination'])
  ON CONFLICT (id) DO NOTHING;

  -- Transport corridors
  INSERT INTO transport_corridors (id, origin_city_id, destination_city_id, mode, provider, data_status, base_fare, duration_min, transfers, comfort) VALUES
    ('cor-delhi-rishikesh-train', 'delhi', 'rishikesh', 'train', 'Indian Railways (IRCTC)', 'SCHEDULED', 300, 300, 0, 'sleeper'),
    ('cor-delhi-rishikesh-cab', 'delhi', 'rishikesh', 'cab', 'Outstation cab aggregators', 'ESTIMATED', 1800, 360, 0, 'private'),
    ('cor-delhi-jaipur-train', 'delhi', 'jaipur', 'train', 'Indian Railways (IRCTC)', 'SCHEDULED', 500, 270, 0, 'sleeper'),
    ('cor-delhi-jaipur-flight', 'delhi', 'jaipur', 'flight', 'Multiple airlines', 'ESTIMATED', 2500, 60, 0, 'economy')
  ON CONFLICT (id) DO NOTHING;

END $$;

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE users IS 'Public profiles keyed by Supabase Auth user id; credentials stay in auth.users.';
COMMENT ON TABLE itineraries IS 'Trip plans; days/activities normalized, plan JSONB snapshot.';
COMMENT ON TABLE price_alerts IS 'Watchlist only. MONITORING_UNAVAILABLE — no licensed live price feed.';
COMMENT ON TABLE bookings IS 'User-recorded external confirmations; TripWeaver never processes payment.';
COMMENT ON COLUMN itineraries.share_token IS 'Read-only public share token; never exposes account details.';
COMMENT ON COLUMN group_votes.option_type IS 'destination | transport | stay | activity | date';
COMMENT ON COLUMN price_alerts.status IS 'Always MONITORING_UNAVAILABLE in this release.';

SELECT 'TripWeaver schema generated: 38 tables, RLS, indexes and seed data.' AS result;
`;

mkdirSync('database', { recursive: true });
writeFileSync(OUT, sql, 'utf8');
console.log(`Wrote ${OUT} (${sql.length} bytes, ${sql.split('\n').length} lines)`);
