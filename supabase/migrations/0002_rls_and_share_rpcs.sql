-- Koto Row-Level Security & Capability Share Link RPCs (Idempotent)

-- Enable RLS on ALL 10 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transit_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transit_route_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_collaborators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

-- Access Control Helper Functions
CREATE OR REPLACE FUNCTION public.can_read_trip(p_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.trips t
    WHERE t.id = p_trip_id AND t.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.trip_collaborators tc
    WHERE tc.trip_id = p_trip_id AND tc.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_write_trip(p_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.trips t
    WHERE t.id = p_trip_id AND t.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.trip_collaborators tc
    WHERE tc.trip_id = p_trip_id
      AND tc.user_id = auth.uid()
      AND tc.role = 'editor'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_trip_owner(p_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.trips t
    WHERE t.id = p_trip_id AND t.owner_id = auth.uid()
  );
$$;

-- 1. profiles policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE USING (id = auth.uid());

-- 2. trips policies
DROP POLICY IF EXISTS "trips_select_member" ON public.trips;
CREATE POLICY "trips_select_member" ON public.trips
  FOR SELECT USING (public.can_read_trip(id));

DROP POLICY IF EXISTS "trips_insert_owner" ON public.trips;
CREATE POLICY "trips_insert_owner" ON public.trips
  FOR INSERT WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "trips_update_writer" ON public.trips;
CREATE POLICY "trips_update_writer" ON public.trips
  FOR UPDATE USING (public.can_write_trip(id)) WITH CHECK (public.can_write_trip(id));

DROP POLICY IF EXISTS "trips_delete_owner" ON public.trips;
CREATE POLICY "trips_delete_owner" ON public.trips
  FOR DELETE USING (owner_id = auth.uid());

-- 3. destinations policies
DROP POLICY IF EXISTS "destinations_select" ON public.destinations;
CREATE POLICY "destinations_select" ON public.destinations
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "destinations_insert" ON public.destinations;
CREATE POLICY "destinations_insert" ON public.destinations
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "destinations_update" ON public.destinations;
CREATE POLICY "destinations_update" ON public.destinations
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "destinations_delete" ON public.destinations;
CREATE POLICY "destinations_delete" ON public.destinations
  FOR DELETE USING (public.can_write_trip(trip_id));

-- 4. itinerary_days policies
DROP POLICY IF EXISTS "itinerary_days_select" ON public.itinerary_days;
CREATE POLICY "itinerary_days_select" ON public.itinerary_days
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "itinerary_days_insert" ON public.itinerary_days;
CREATE POLICY "itinerary_days_insert" ON public.itinerary_days
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "itinerary_days_update" ON public.itinerary_days;
CREATE POLICY "itinerary_days_update" ON public.itinerary_days
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "itinerary_days_delete" ON public.itinerary_days;
CREATE POLICY "itinerary_days_delete" ON public.itinerary_days
  FOR DELETE USING (public.can_write_trip(trip_id));

-- 5. place_blocks policies
DROP POLICY IF EXISTS "place_blocks_select" ON public.place_blocks;
CREATE POLICY "place_blocks_select" ON public.place_blocks
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "place_blocks_insert" ON public.place_blocks;
CREATE POLICY "place_blocks_insert" ON public.place_blocks
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "place_blocks_update" ON public.place_blocks;
CREATE POLICY "place_blocks_update" ON public.place_blocks
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "place_blocks_delete" ON public.place_blocks;
CREATE POLICY "place_blocks_delete" ON public.place_blocks
  FOR DELETE USING (public.can_write_trip(trip_id));

-- 6. timeline_items policies
DROP POLICY IF EXISTS "timeline_items_select" ON public.timeline_items;
CREATE POLICY "timeline_items_select" ON public.timeline_items
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "timeline_items_insert" ON public.timeline_items;
CREATE POLICY "timeline_items_insert" ON public.timeline_items
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "timeline_items_update" ON public.timeline_items;
CREATE POLICY "timeline_items_update" ON public.timeline_items
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "timeline_items_delete" ON public.timeline_items;
CREATE POLICY "timeline_items_delete" ON public.timeline_items
  FOR DELETE USING (public.can_write_trip(trip_id));

-- 7. transit_segments policies
DROP POLICY IF EXISTS "transit_segments_select" ON public.transit_segments;
CREATE POLICY "transit_segments_select" ON public.transit_segments
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "transit_segments_insert" ON public.transit_segments;
CREATE POLICY "transit_segments_insert" ON public.transit_segments
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "transit_segments_update" ON public.transit_segments;
CREATE POLICY "transit_segments_update" ON public.transit_segments
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "transit_segments_delete" ON public.transit_segments;
CREATE POLICY "transit_segments_delete" ON public.transit_segments
  FOR DELETE USING (public.can_write_trip(trip_id));

-- 8. transit_route_cache policies (non-PII shared OSRM route cache for authenticated users)
DROP POLICY IF EXISTS "transit_route_cache_select" ON public.transit_route_cache;
CREATE POLICY "transit_route_cache_select" ON public.transit_route_cache
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "transit_route_cache_insert" ON public.transit_route_cache;
CREATE POLICY "transit_route_cache_insert" ON public.transit_route_cache
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "transit_route_cache_update" ON public.transit_route_cache;
CREATE POLICY "transit_route_cache_update" ON public.transit_route_cache
  FOR UPDATE USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');

-- 9. trip_collaborators policies
DROP POLICY IF EXISTS "trip_collaborators_select" ON public.trip_collaborators;
CREATE POLICY "trip_collaborators_select" ON public.trip_collaborators
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "trip_collaborators_insert_owner" ON public.trip_collaborators;
CREATE POLICY "trip_collaborators_insert_owner" ON public.trip_collaborators
  FOR INSERT WITH CHECK (public.is_trip_owner(trip_id));

DROP POLICY IF EXISTS "trip_collaborators_update_owner" ON public.trip_collaborators;
CREATE POLICY "trip_collaborators_update_owner" ON public.trip_collaborators
  FOR UPDATE USING (public.is_trip_owner(trip_id)) WITH CHECK (public.is_trip_owner(trip_id));

DROP POLICY IF EXISTS "trip_collaborators_delete_owner_or_self" ON public.trip_collaborators;
CREATE POLICY "trip_collaborators_delete_owner_or_self" ON public.trip_collaborators
  FOR DELETE USING (public.is_trip_owner(trip_id) OR user_id = auth.uid());

-- 10. share_links policies (strictly owner-only management)
DROP POLICY IF EXISTS "share_links_select_owner" ON public.share_links;
CREATE POLICY "share_links_select_owner" ON public.share_links
  FOR SELECT USING (public.is_trip_owner(trip_id));

DROP POLICY IF EXISTS "share_links_insert_owner" ON public.share_links;
CREATE POLICY "share_links_insert_owner" ON public.share_links
  FOR INSERT WITH CHECK (public.is_trip_owner(trip_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "share_links_update_owner" ON public.share_links;
CREATE POLICY "share_links_update_owner" ON public.share_links
  FOR UPDATE USING (public.is_trip_owner(trip_id)) WITH CHECK (public.is_trip_owner(trip_id));

DROP POLICY IF EXISTS "share_links_delete_owner" ON public.share_links;
CREATE POLICY "share_links_delete_owner" ON public.share_links
  FOR DELETE USING (public.is_trip_owner(trip_id));

-- Capability-Link RPC: get_shared_trip_snapshot
-- Returns full nested JSON snapshot + permission if token is valid, else NULL
CREATE OR REPLACE FUNCTION public.get_shared_trip_snapshot(p_raw_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash text;
  v_link public.share_links%ROWTYPE;
  v_trip jsonb;
  v_destinations jsonb;
  v_days jsonb;
  v_blocks jsonb;
  v_items jsonb;
  v_segments jsonb;
BEGIN
  IF p_raw_token IS NULL OR length(trim(p_raw_token)) = 0 THEN
    RETURN NULL;
  END IF;

  v_hash := encode(digest(p_raw_token, 'sha256'), 'hex');

  SELECT *
  INTO v_link
  FROM public.share_links
  WHERE token_hash = v_hash
    AND revoked_at IS NULL
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT to_jsonb(t)
  INTO v_trip
  FROM public.trips t
  WHERE t.id = v_link.trip_id;

  IF v_trip IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(d) ORDER BY d.sort_key ASC), '[]'::jsonb)
  INTO v_destinations
  FROM public.destinations d
  WHERE d.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(dy) ORDER BY dy.sort_key ASC), '[]'::jsonb)
  INTO v_days
  FROM public.itinerary_days dy
  WHERE dy.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(pb) ORDER BY pb.created_at ASC), '[]'::jsonb)
  INTO v_blocks
  FROM public.place_blocks pb
  WHERE pb.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(ti) ORDER BY ti.sort_key ASC), '[]'::jsonb)
  INTO v_items
  FROM public.timeline_items ti
  WHERE ti.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(ts)), '[]'::jsonb)
  INTO v_segments
  FROM public.transit_segments ts
  WHERE ts.trip_id = v_link.trip_id;

  RETURN jsonb_build_object(
    'permission', v_link.permission,
    'label', v_link.label,
    'expires_at', v_link.expires_at,
    'trip', v_trip,
    'destinations', v_destinations,
    'days', v_days,
    'place_blocks', v_blocks,
    'timeline_items', v_items,
    'transit_segments', v_segments
  );
END;
$$;

-- Capability-Link RPC: claim_share_link
-- Upserts authenticated user into trip_collaborators without downgrading owner/editor
CREATE OR REPLACE FUNCTION public.claim_share_link(p_raw_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid;
  v_hash text;
  v_link public.share_links%ROWTYPE;
  v_owner_id uuid;
  v_target_role text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to claim share link';
  END IF;

  IF p_raw_token IS NULL OR length(trim(p_raw_token)) = 0 THEN
    RETURN NULL;
  END IF;

  v_hash := encode(digest(p_raw_token, 'sha256'), 'hex');

  SELECT *
  INTO v_link
  FROM public.share_links
  WHERE token_hash = v_hash
    AND revoked_at IS NULL
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.trips WHERE id = v_link.trip_id;
  IF v_owner_id = v_uid THEN
    RETURN v_link.trip_id;
  END IF;

  v_target_role := CASE WHEN v_link.permission = 'edit' THEN 'editor' ELSE 'viewer' END;

  INSERT INTO public.trip_collaborators (trip_id, user_id, role)
  VALUES (v_link.trip_id, v_uid, v_target_role)
  ON CONFLICT (trip_id, user_id) DO UPDATE
  SET role = CASE
    WHEN public.trip_collaborators.role = 'editor' OR EXCLUDED.role = 'editor' THEN 'editor'
    ELSE 'viewer'
  END;

  RETURN v_link.trip_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_shared_trip_snapshot(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_trip_snapshot(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.claim_share_link(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_share_link(text) TO authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
