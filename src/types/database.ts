import type {
  BookingStatus,
  CollaboratorRole,
  GeoJsonLineString,
  PlaceCategory,
  SharePermission,
  SourceLink,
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
