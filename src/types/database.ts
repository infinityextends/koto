import type {
  BookingStatus,
  CloudConnectionStatus,
  CloudProvider,
  CollaboratorRole,
  ExpenseCategory,
  GeoJsonLineString,
  PlaceCategory,
  SharePermission,
  SourceLink,
  SplitType,
  TransitMode,
} from "./domain";

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  default_currency: string;
  created_at: string;
}

export interface TripRow {
  id: string;
  owner_id: string;
  title: string;
  subtitle: string | null;
  country_code: string | null;
  cover_emoji: string;
  cover_color: string;
  start_date: string | null;
  end_date: string | null;
  default_currency: string;
  is_archived: boolean;
  drive_folder_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DestinationRow {
  id: string;
  trip_id: string;
  name: string;
  region: string | null;
  notes: string | null;
  start_date: string | null;
  end_date: string | null;
  center_lat: number | null;
  center_lng: number | null;
  arrival_transit_summary: string | null;
  sort_key: string;
  drive_folder_id?: string | null;
  created_at: string;
}

export interface ItineraryDayRow {
  id: string;
  trip_id: string;
  destination_id: string;
  day_number: number;
  date: string | null;
  title: string;
  summary_notes: string | null;
  sort_key: string;
  created_at: string;
}

export interface PlaceBlockRow {
  id: string;
  trip_id: string;
  destination_id: string | null;
  title: string;
  category: PlaceCategory;
  address: string | null;
  lat: number | null;
  lng: number | null;
  google_maps_url: string | null;
  cover_image_url: string | null;
  estimated_duration_min: number;
  cost_amount: number | null;
  cost_currency: string;
  opening_hours: string | null;
  booking_status: BookingStatus;
  booking_url: string | null;
  booking_ref: string | null;
  source_links: SourceLink[];
  tags: string[];
  notes: string | null;
  drive_folder_id?: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineItemRow {
  id: string;
  trip_id: string;
  day_id: string;
  block_id: string;
  sort_key: string;
  start_time: string | null;
  duration_min: number;
  slot_notes: string | null;
  is_completed: boolean;
  created_at: string;
}

export interface TransitSegmentRow {
  id: string;
  trip_id: string;
  day_id: string;
  from_item_id: string;
  to_item_id: string;
  mode: TransitMode;
  duration_min: number | null;
  distance_m: number | null;
  line_name: string | null;
  cost_amount: number | null;
  cost_currency: string | null;
  notes: string | null;
  route_geojson: GeoJsonLineString | null;
  is_manual_override: boolean;
}

export interface TransitRouteCacheRow {
  cache_key: string;
  distance_m: number;
  duration_min: number;
  route_geojson: GeoJsonLineString | null;
  cached_at: string;
}

export interface TripCollaboratorRow {
  trip_id: string;
  user_id: string;
  role: CollaboratorRole;
  added_at: string;
}

export interface ShareLinkRow {
  id: string;
  trip_id: string;
  token_hash: string;
  permission: SharePermission;
  label: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_by: string;
  created_at: string;
}

export interface TripMemberRow {
  id: string;
  trip_id: string;
  user_id: string | null;
  display_name: string;
  email: string | null;
  payment_handle: string | null;
  avatar_color: string;
  avatar_emoji: string | null;
  is_active: boolean;
  created_at: string;
}

export interface TripExpenseRow {
  id: string;
  trip_id: string;
  day_id: string | null;
  place_block_id: string | null;
  transit_segment_id: string | null;
  title: string;
  category: ExpenseCategory;
  paid_by_member_id: string;
  amount_minor: number;
  currency: string;
  fx_rate_to_base: number;
  split_type: SplitType;
  expense_date: string;
  notes: string | null;
  is_settlement: boolean;
  receipt_photo_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseSplitRow {
  id: string;
  trip_id: string;
  expense_id: string;
  member_id: string;
  share_amount_minor: number;
  share_value: number | null;
}

export interface UserCloudConnectionRow {
  id: string;
  user_id: string;
  provider: CloudProvider;
  account_email: string;
  account_name: string | null;
  access_token_encrypted: string;
  refresh_token_encrypted: string;
  token_expires_at: string;
  scopes: string[];
  root_folder_id: string | null;
  storage_used_bytes: number | null;
  storage_limit_bytes: number | null;
  status: CloudConnectionStatus;
  verified_at: string;
  updated_at: string;
}

export interface TripPhotoRow {
  id: string;
  trip_id: string;
  destination_id: string | null;
  day_id: string | null;
  place_block_id: string | null;
  owner_user_id: string;
  drive_file_id: string;
  drive_folder_id: string;
  drive_web_view_link: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number | null;
  width: number | null;
  height: number | null;
  caption: string | null;
  taken_at: string | null;
  is_cover: boolean;
  created_at: string;
}
