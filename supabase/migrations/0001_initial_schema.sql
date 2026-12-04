-- Koto Initial Schema (Idempotent)
-- All 10 tables, pgcrypto extension, indexes, and triggers

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  avatar_url text,
  default_currency text NOT NULL DEFAULT 'USD',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper trigger for updated_at columns
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. trips
CREATE TABLE IF NOT EXISTS public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  subtitle text,
  country_code text,
  cover_emoji text NOT NULL DEFAULT '✦',
  cover_color text NOT NULL DEFAULT '#EFECE6',
  start_date date,
  end_date date,
  default_currency text NOT NULL DEFAULT 'JPY',
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trips_set_updated_at ON public.trips;
CREATE TRIGGER trips_set_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_trips_owner_id ON public.trips(owner_id);

-- 3. destinations
CREATE TABLE IF NOT EXISTS public.destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  name text NOT NULL,
  region text,
  notes text,
  start_date date,
  end_date date,
  center_lat double precision,
  center_lng double precision,
  arrival_transit_summary text,
  sort_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_destinations_trip_sort ON public.destinations(trip_id, sort_key);

-- 4. itinerary_days
CREATE TABLE IF NOT EXISTS public.itinerary_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  day_number int NOT NULL,
  date date,
  title text NOT NULL,
  summary_notes text,
  sort_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_itinerary_days_dest_sort ON public.itinerary_days(destination_id, sort_key);
CREATE INDEX IF NOT EXISTS idx_itinerary_days_trip_id ON public.itinerary_days(trip_id);

-- 5. place_blocks
CREATE TABLE IF NOT EXISTS public.place_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  destination_id uuid REFERENCES public.destinations(id) ON DELETE SET NULL,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'other' CHECK (
    category IN ('food', 'cafe', 'sightseeing', 'stay', 'shopping', 'nature', 'nightlife', 'activity', 'transit', 'other')
  ),
  address text,
  lat double precision,
  lng double precision,
  google_maps_url text,
  cover_image_url text,
  estimated_duration_min int NOT NULL DEFAULT 60,
  cost_amount numeric(10, 2),
  cost_currency text NOT NULL DEFAULT 'USD',
  opening_hours text,
  booking_status text NOT NULL DEFAULT 'none' CHECK (
    booking_status IN ('none', 'to_book', 'booked', 'paid')
  ),
  booking_url text,
  booking_ref text,
  source_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS place_blocks_set_updated_at ON public.place_blocks;
CREATE TRIGGER place_blocks_set_updated_at
  BEFORE UPDATE ON public.place_blocks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_place_blocks_trip_id ON public.place_blocks(trip_id);
CREATE INDEX IF NOT EXISTS idx_place_blocks_destination_id ON public.place_blocks(destination_id);

-- 6. timeline_items
CREATE TABLE IF NOT EXISTS public.timeline_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  day_id uuid NOT NULL REFERENCES public.itinerary_days(id) ON DELETE CASCADE,
  block_id uuid NOT NULL REFERENCES public.place_blocks(id) ON DELETE CASCADE,
  sort_key text NOT NULL,
  start_time time,
  duration_min int NOT NULL DEFAULT 60,
  slot_notes text,
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_timeline_items_day_sort ON public.timeline_items(day_id, sort_key);
CREATE INDEX IF NOT EXISTS idx_timeline_items_trip_id ON public.timeline_items(trip_id);
CREATE INDEX IF NOT EXISTS idx_timeline_items_block_id ON public.timeline_items(block_id);

-- 7. transit_segments
CREATE TABLE IF NOT EXISTS public.transit_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  day_id uuid NOT NULL REFERENCES public.itinerary_days(id) ON DELETE CASCADE,
  from_item_id uuid NOT NULL REFERENCES public.timeline_items(id) ON DELETE CASCADE,
  to_item_id uuid NOT NULL REFERENCES public.timeline_items(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'walk' CHECK (
    mode IN ('walk', 'metro', 'train', 'tram', 'shinkansen', 'bus', 'taxi', 'drive', 'bike', 'ferry', 'flight', 'other')
  ),
  duration_min int,
  distance_m int,
  line_name text,
  cost_amount numeric(10, 2),
  cost_currency text,
  notes text,
  route_geojson jsonb,
  is_manual_override boolean NOT NULL DEFAULT false,
  UNIQUE (from_item_id, to_item_id)
);

CREATE INDEX IF NOT EXISTS idx_transit_segments_day_id ON public.transit_segments(day_id);
CREATE INDEX IF NOT EXISTS idx_transit_segments_trip_id ON public.transit_segments(trip_id);

-- 8. transit_route_cache
CREATE TABLE IF NOT EXISTS public.transit_route_cache (
  cache_key text PRIMARY KEY,
  distance_m int NOT NULL,
  duration_min int NOT NULL,
  route_geojson jsonb,
  cached_at timestamptz NOT NULL DEFAULT now()
);

-- 9. trip_collaborators
CREATE TABLE IF NOT EXISTS public.trip_collaborators (
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('viewer', 'editor')),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (trip_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_trip_collaborators_user_id ON public.trip_collaborators(user_id);

-- 10. share_links
CREATE TABLE IF NOT EXISTS public.share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  permission text NOT NULL CHECK (permission IN ('view', 'edit')),
  label text,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_share_links_trip_id ON public.share_links(trip_id);
CREATE INDEX IF NOT EXISTS idx_share_links_token_hash ON public.share_links(token_hash);
