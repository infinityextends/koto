-- Koto v2 Expansion: Trip Members, Splitwise Expenses & Google Drive Photo Vault (Idempotent)

-- 1. Drive folder tracking columns on existing tables
ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS drive_folder_id text;

ALTER TABLE public.destinations
  ADD COLUMN IF NOT EXISTS drive_folder_id text;

ALTER TABLE public.place_blocks
  ADD COLUMN IF NOT EXISTS drive_folder_id text;

-- 2. trip_members (Named companions — works with or without Koto accounts)
CREATE TABLE IF NOT EXISTS public.trip_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  email text,
  payment_handle text,
  avatar_color text NOT NULL DEFAULT '#F9EAE4',
  avatar_emoji text DEFAULT '✦',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trip_members_trip_id ON public.trip_members(trip_id);
CREATE INDEX IF NOT EXISTS idx_trip_members_user_id ON public.trip_members(user_id);

-- 3. trip_expenses (Splitwise-grade ledger; receipt_photo_id FK added after trip_photos)
CREATE TABLE IF NOT EXISTS public.trip_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  day_id uuid REFERENCES public.itinerary_days(id) ON DELETE SET NULL,
  place_block_id uuid REFERENCES public.place_blocks(id) ON DELETE SET NULL,
  transit_segment_id uuid REFERENCES public.transit_segments(id) ON DELETE SET NULL,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'other' CHECK (
    category IN ('food', 'cafe', 'stay', 'transit', 'sightseeing', 'shopping', 'activity', 'settlement', 'other')
  ),
  paid_by_member_id uuid NOT NULL REFERENCES public.trip_members(id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL DEFAULT 'JPY',
  fx_rate_to_base numeric(12, 6) NOT NULL DEFAULT 1.0 CHECK (fx_rate_to_base > 0),
  split_type text NOT NULL DEFAULT 'equal' CHECK (
    split_type IN ('equal', 'exact', 'percentage', 'shares')
  ),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  is_settlement boolean NOT NULL DEFAULT false,
  receipt_photo_id uuid,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trip_expenses_set_updated_at ON public.trip_expenses;
CREATE TRIGGER trip_expenses_set_updated_at
  BEFORE UPDATE ON public.trip_expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_trip_expenses_trip_id ON public.trip_expenses(trip_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_trip_expenses_day_id ON public.trip_expenses(day_id);
CREATE INDEX IF NOT EXISTS idx_trip_expenses_paid_by ON public.trip_expenses(paid_by_member_id);

-- 4. expense_splits
CREATE TABLE IF NOT EXISTS public.expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  expense_id uuid NOT NULL REFERENCES public.trip_expenses(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.trip_members(id) ON DELETE RESTRICT,
  share_amount_minor bigint NOT NULL CHECK (share_amount_minor >= 0),
  share_value numeric(10, 4),
  UNIQUE (expense_id, member_id)
);

CREATE INDEX IF NOT EXISTS idx_expense_splits_trip_id ON public.expense_splits(trip_id);
CREATE INDEX IF NOT EXISTS idx_expense_splits_expense_id ON public.expense_splits(expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_splits_member_id ON public.expense_splits(member_id);

-- 5. user_cloud_connections (Encrypted personal Google Drive link)
CREATE TABLE IF NOT EXISTS public.user_cloud_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'google_drive' CHECK (provider IN ('google_drive')),
  account_email text NOT NULL,
  account_name text,
  access_token_encrypted text NOT NULL,
  refresh_token_encrypted text NOT NULL,
  token_expires_at timestamptz NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}',
  root_folder_id text,
  storage_used_bytes bigint,
  storage_limit_bytes bigint,
  status text NOT NULL DEFAULT 'verified' CHECK (
    status IN ('verified', 'needs_reauth', 'revoked')
  ),
  verified_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);

DROP TRIGGER IF EXISTS user_cloud_connections_set_updated_at ON public.user_cloud_connections;
CREATE TRIGGER user_cloud_connections_set_updated_at
  BEFORE UPDATE ON public.user_cloud_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. trip_photos (Lightweight metadata pointing to user's Google Drive)
CREATE TABLE IF NOT EXISTS public.trip_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  destination_id uuid REFERENCES public.destinations(id) ON DELETE SET NULL,
  day_id uuid REFERENCES public.itinerary_days(id) ON DELETE SET NULL,
  place_block_id uuid REFERENCES public.place_blocks(id) ON DELETE SET NULL,
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  drive_file_id text NOT NULL,
  drive_folder_id text NOT NULL,
  drive_web_view_link text,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint,
  width int,
  height int,
  caption text,
  taken_at timestamptz,
  is_cover boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trip_id, drive_file_id)
);

CREATE INDEX IF NOT EXISTS idx_trip_photos_trip_id ON public.trip_photos(trip_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trip_photos_place_block_id ON public.trip_photos(place_block_id);
CREATE INDEX IF NOT EXISTS idx_trip_photos_destination_id ON public.trip_photos(destination_id);
CREATE INDEX IF NOT EXISTS idx_trip_photos_day_id ON public.trip_photos(day_id);

-- Add deferred FK from trip_expenses.receipt_photo_id -> trip_photos(id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'trip_expenses_receipt_photo_id_fkey'
      AND conrelid = 'public.trip_expenses'::regclass
  ) THEN
    ALTER TABLE public.trip_expenses
      ADD CONSTRAINT trip_expenses_receipt_photo_id_fkey
      FOREIGN KEY (receipt_photo_id)
      REFERENCES public.trip_photos(id)
      ON DELETE SET NULL;
  END IF;
END
$$;

-- 7. Enable Row-Level Security on ALL 5 new tables
ALTER TABLE public.trip_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cloud_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_photos ENABLE ROW LEVEL SECURITY;

-- trip_members policies
DROP POLICY IF EXISTS "trip_members_select" ON public.trip_members;
CREATE POLICY "trip_members_select" ON public.trip_members
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "trip_members_insert" ON public.trip_members;
CREATE POLICY "trip_members_insert" ON public.trip_members
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "trip_members_update" ON public.trip_members;
CREATE POLICY "trip_members_update" ON public.trip_members
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "trip_members_delete" ON public.trip_members;
CREATE POLICY "trip_members_delete" ON public.trip_members
  FOR DELETE USING (public.can_write_trip(trip_id));

-- trip_expenses policies
DROP POLICY IF EXISTS "trip_expenses_select" ON public.trip_expenses;
CREATE POLICY "trip_expenses_select" ON public.trip_expenses
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "trip_expenses_insert" ON public.trip_expenses;
CREATE POLICY "trip_expenses_insert" ON public.trip_expenses
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "trip_expenses_update" ON public.trip_expenses;
CREATE POLICY "trip_expenses_update" ON public.trip_expenses
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "trip_expenses_delete" ON public.trip_expenses;
CREATE POLICY "trip_expenses_delete" ON public.trip_expenses
  FOR DELETE USING (public.can_write_trip(trip_id));

-- expense_splits policies
DROP POLICY IF EXISTS "expense_splits_select" ON public.expense_splits;
CREATE POLICY "expense_splits_select" ON public.expense_splits
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "expense_splits_insert" ON public.expense_splits;
CREATE POLICY "expense_splits_insert" ON public.expense_splits
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "expense_splits_update" ON public.expense_splits;
CREATE POLICY "expense_splits_update" ON public.expense_splits
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "expense_splits_delete" ON public.expense_splits;
CREATE POLICY "expense_splits_delete" ON public.expense_splits
  FOR DELETE USING (public.can_write_trip(trip_id));

-- trip_photos policies
DROP POLICY IF EXISTS "trip_photos_select" ON public.trip_photos;
CREATE POLICY "trip_photos_select" ON public.trip_photos
  FOR SELECT USING (public.can_read_trip(trip_id));

DROP POLICY IF EXISTS "trip_photos_insert" ON public.trip_photos;
CREATE POLICY "trip_photos_insert" ON public.trip_photos
  FOR INSERT WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "trip_photos_update" ON public.trip_photos;
CREATE POLICY "trip_photos_update" ON public.trip_photos
  FOR UPDATE USING (public.can_write_trip(trip_id)) WITH CHECK (public.can_write_trip(trip_id));

DROP POLICY IF EXISTS "trip_photos_delete" ON public.trip_photos;
CREATE POLICY "trip_photos_delete" ON public.trip_photos
  FOR DELETE USING (public.can_write_trip(trip_id));

-- user_cloud_connections policies (Extra strict: strictly own user_id ONLY)
DROP POLICY IF EXISTS "user_cloud_connections_select_own" ON public.user_cloud_connections;
CREATE POLICY "user_cloud_connections_select_own" ON public.user_cloud_connections
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_cloud_connections_insert_own" ON public.user_cloud_connections;
CREATE POLICY "user_cloud_connections_insert_own" ON public.user_cloud_connections
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_cloud_connections_update_own" ON public.user_cloud_connections;
CREATE POLICY "user_cloud_connections_update_own" ON public.user_cloud_connections
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_cloud_connections_delete_own" ON public.user_cloud_connections;
CREATE POLICY "user_cloud_connections_delete_own" ON public.user_cloud_connections
  FOR DELETE USING (auth.uid() = user_id);

-- 8. Update get_shared_trip_snapshot to include members, expenses, expense_splits, and photos
-- NEVER exposes user_cloud_connections tokens.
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
  v_members jsonb;
  v_expenses jsonb;
  v_expense_splits jsonb;
  v_photos jsonb;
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

  SELECT COALESCE(jsonb_agg(to_jsonb(tm) ORDER BY tm.created_at ASC), '[]'::jsonb)
  INTO v_members
  FROM public.trip_members tm
  WHERE tm.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(te) ORDER BY te.expense_date DESC, te.created_at DESC), '[]'::jsonb)
  INTO v_expenses
  FROM public.trip_expenses te
  WHERE te.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(es)), '[]'::jsonb)
  INTO v_expense_splits
  FROM public.expense_splits es
  WHERE es.trip_id = v_link.trip_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(tp) ORDER BY tp.created_at DESC), '[]'::jsonb)
  INTO v_photos
  FROM public.trip_photos tp
  WHERE tp.trip_id = v_link.trip_id;

  RETURN jsonb_build_object(
    'permission', v_link.permission,
    'label', v_link.label,
    'expires_at', v_link.expires_at,
    'trip', v_trip,
    'destinations', v_destinations,
    'days', v_days,
    'place_blocks', v_blocks,
    'timeline_items', v_items,
    'transit_segments', v_segments,
    'members', v_members,
    'expenses', v_expenses,
    'expense_splits', v_expense_splits,
    'photos', v_photos
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_shared_trip_snapshot(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_trip_snapshot(text) TO anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
