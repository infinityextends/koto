import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { z } from "zod";
import {
  BOOKING_STATUSES,
  EXPENSE_CATEGORIES,
  PLACE_CATEGORIES,
  SHARE_PERMISSIONS,
  SOURCE_PLATFORMS,
  SPLIT_TYPES,
  TRANSIT_MODES,
  type BudgetSummary,
  type CloudConnectionSummary,
  type CollaboratorSummary,
  type DayWithTimeline,
  type DestinationWithDays,
  type GeocodeResult,
  type IngestedPlaceDraft,
  type PlaceBlock,
  type PlaceCategory,
  type ShareLinkSummary,
  type SharePermission,
  type SharedTripSnapshot,
  type SourceLink,
  type TimeOverlap,
  type TimelineItemWithBlock,
  type TransitEstimateResult,
  type TransitMode,
  type TransitSegment,
  type TripExpenseWithSplits,
  type TripMember,
  type TripPhoto,
  type TripWithTree,
} from "./domain";
import type { TripRow } from "./database";

// ============================================================================
// Zod Schemas for All API Routes
// ============================================================================

export const SourceLinkSchema = z.object({
  url: z.string().url(),
  platform: z.enum(SOURCE_PLATFORMS),
  title: z.string().max(300).nullable().optional(),
  note: z.string().max(1000).nullable().optional(),
  added_at: z.string().nullable().optional(),
});

export const IngestRequestSchema = z.object({
  input: z.string().trim().min(1, "Input URL or text is required").max(12000),
  tripId: z.string().uuid().optional(),
  destinationId: z.string().uuid().nullable().optional(),
  manualCaption: z.string().max(8000).optional(),
});

export const GeocodeQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  limit: z.coerce.number().int().min(1).max(15).default(6),
});

export const TransitEstimateRequestSchema = z.object({
  fromLat: z.number().min(-90).max(90),
  fromLng: z.number().min(-180).max(180),
  toLat: z.number().min(-90).max(90),
  toLng: z.number().min(-180).max(180),
  mode: z.enum(TRANSIT_MODES).default("walk"),
  segmentId: z.string().uuid().optional(),
});

export const CreateShareLinkSchema = z.object({
  tripId: z.string().uuid(),
  permission: z.enum(SHARE_PERMISSIONS),
  label: z.string().trim().max(120).nullable().optional(),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
});

export const RevokeShareLinkSchema = z.object({
  id: z.string().uuid(),
  tripId: z.string().uuid(),
});

export const CreateTripSchema = z.object({
  title: z.string().trim().min(1).max(140),
  subtitle: z.string().trim().max(240).nullable().optional(),
  country_code: z.string().trim().max(8).nullable().optional(),
  cover_emoji: z.string().trim().max(16).default("✦"),
  cover_color: z.string().trim().max(20).default("#EFECE6"),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  default_currency: z.string().trim().min(3).max(6).default("JPY"),
});

export const UpdateTripSchema = CreateTripSchema.partial().extend({
  is_archived: z.boolean().optional(),
});

export const CreateDestinationSchema = z.object({
  trip_id: z.string().uuid(),
  name: z.string().trim().min(1).max(140),
  region: z.string().trim().max(140).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  center_lat: z.number().min(-90).max(90).nullable().optional(),
  center_lng: z.number().min(-180).max(180).nullable().optional(),
  arrival_transit_summary: z.string().max(200).nullable().optional(),
  sort_key: z.string().min(1).optional(),
});

export const UpdateDestinationSchema = CreateDestinationSchema.omit({
  trip_id: true,
}).partial();

export const CreateDaySchema = z.object({
  trip_id: z.string().uuid(),
  destination_id: z.string().uuid(),
  day_number: z.number().int().min(1),
  date: z.string().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  summary_notes: z.string().max(4000).nullable().optional(),
  sort_key: z.string().min(1).optional(),
});

export const UpdateDaySchema = CreateDaySchema.omit({
  trip_id: true,
  destination_id: true,
}).partial();

export const CreatePlaceBlockSchema = z.object({
  trip_id: z.string().uuid(),
  destination_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  category: z.enum(PLACE_CATEGORIES).default("other"),
  address: z.string().max(400).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  google_maps_url: z.string().url().nullable().optional(),
  cover_image_url: z.string().url().nullable().optional(),
  estimated_duration_min: z.number().int().min(5).max(1440).default(60),
  cost_amount: z.number().min(0).nullable().optional(),
  cost_currency: z.string().trim().min(3).max(6).default("USD"),
  opening_hours: z.string().max(240).nullable().optional(),
  booking_status: z.enum(BOOKING_STATUSES).default("none"),
  booking_url: z.string().url().nullable().optional(),
  booking_ref: z.string().max(120).nullable().optional(),
  source_links: z.array(SourceLinkSchema).default([]),
  tags: z.array(z.string().trim().max(40)).default([]),
  notes: z.string().max(8000).nullable().optional(),
});

export const UpdatePlaceBlockSchema = CreatePlaceBlockSchema.omit({
  trip_id: true,
}).partial();

export const CreateTimelineItemSchema = z.object({
  id: z.string().uuid().optional(),
  trip_id: z.string().uuid(),
  day_id: z.string().uuid(),
  block_id: z.string().uuid(),
  sort_key: z.string().min(1),
  start_time: z.string().nullable().optional(),
  duration_min: z.number().int().min(5).max(1440).default(60),
  slot_notes: z.string().max(2000).nullable().optional(),
  is_completed: z.boolean().default(false),
});

export const UpdateTimelineItemSchema = z.object({
  day_id: z.string().uuid().optional(),
  sort_key: z.string().min(1).optional(),
  start_time: z.string().nullable().optional(),
  duration_min: z.number().int().min(5).max(1440).optional(),
  slot_notes: z.string().max(2000).nullable().optional(),
  is_completed: z.boolean().optional(),
});

export const ReorderTimelineSchema = z.object({
  trip_id: z.string().uuid(),
  day_id: z.string().uuid(),
  ordered_item_ids: z.array(z.string().uuid()),
});

export const UpsertTransitSegmentSchema = z.object({
  trip_id: z.string().uuid(),
  day_id: z.string().uuid(),
  from_item_id: z.string().uuid(),
  to_item_id: z.string().uuid(),
  mode: z.enum(TRANSIT_MODES).default("walk"),
  duration_min: z.number().int().min(0).max(2880).nullable().optional(),
  distance_m: z.number().int().min(0).nullable().optional(),
  line_name: z.string().max(160).nullable().optional(),
  cost_amount: z.number().min(0).nullable().optional(),
  cost_currency: z.string().trim().min(3).max(6).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  is_manual_override: z.boolean().default(false),
});

// ============================================================================
// Koto v2 Zod Schemas: Members, Expenses, Splits & Google Drive Photo Vault
// ============================================================================

export const CreateTripMemberSchema = z.object({
  display_name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(160).nullable().optional(),
  payment_handle: z.string().trim().max(120).nullable().optional(),
  avatar_color: z.string().trim().max(24).default("#F9EAE4"),
  avatar_emoji: z.string().trim().max(16).nullable().default("✦"),
  user_id: z.string().uuid().nullable().optional(),
});

export const UpdateTripMemberSchema = CreateTripMemberSchema.partial().extend({
  is_active: z.boolean().optional(),
});

export const SplitParticipantInputSchema = z.object({
  memberId: z.string().uuid(),
  exactAmountMinor: z.number().int().min(0).optional(),
  percentage: z.number().min(0).max(100).optional(),
  shares: z.number().positive().max(1000).optional(),
});

export const CreateExpenseSchema = z.object({
  day_id: z.string().uuid().nullable().optional(),
  place_block_id: z.string().uuid().nullable().optional(),
  transit_segment_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  category: z.enum(EXPENSE_CATEGORIES).default("other"),
  paid_by_member_id: z.string().uuid(),
  amount_minor: z.number().int().positive(),
  currency: z.string().trim().min(3).max(6).default("JPY"),
  fx_rate_to_base: z.number().positive().default(1),
  split_type: z.enum(SPLIT_TYPES).default("equal"),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().max(2000).nullable().optional(),
  is_settlement: z.boolean().default(false),
  receipt_photo_id: z.string().uuid().nullable().optional(),
  participants: z.array(SplitParticipantInputSchema).min(1),
});

export const UpdateExpenseSchema = CreateExpenseSchema.partial();

export const FxRateQuerySchema = z.object({
  from: z.string().trim().min(3).max(6).transform((s) => s.toUpperCase()),
  to: z.string().trim().min(3).max(6).transform((s) => s.toUpperCase()),
});

export const UploadSessionRequestSchema = z.object({
  tripId: z.string().uuid(),
  destinationId: z.string().uuid().nullable().optional(),
  dayId: z.string().uuid().nullable().optional(),
  placeBlockId: z.string().uuid().nullable().optional(),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().nonnegative().optional(),
});

export const CompletePhotoUploadSchema = z.object({
  tripId: z.string().uuid(),
  destinationId: z.string().uuid().nullable().optional(),
  dayId: z.string().uuid().nullable().optional(),
  placeBlockId: z.string().uuid().nullable().optional(),
  driveFileId: z.string().trim().min(1).max(255),
  driveFolderId: z.string().trim().min(1).max(255),
  driveWebViewLink: z.string().url().nullable().optional(),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().nonnegative().nullable().optional(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  caption: z.string().max(1000).nullable().optional(),
  takenAt: z.string().nullable().optional(),
  isCover: z.boolean().optional(),
});

export const SyncDriveFolderSchema = z.object({
  tripId: z.string().uuid(),
  destinationId: z.string().uuid().nullable().optional(),
  placeBlockId: z.string().uuid().nullable().optional(),
});

export const UpdatePhotoSchema = z.object({
  caption: z.string().max(1000).nullable().optional(),
  is_cover: z.boolean().optional(),
});

// ============================================================================
// Shared UI & Feature Component Prop Contracts (Wave 1 Boundaries)
// ============================================================================

export interface UiButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
}

export interface UiBadgeProps {
  children: ReactNode;
  category?: PlaceCategory;
  variant?: "default" | "accent" | "subtle" | "outline";
  className?: string;
}

export interface UiCardProps {
  children: ReactNode;
  className?: string;
  subtle?: boolean;
  interactive?: boolean;
}

export interface UiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: ReactNode;
  maxWidthClassName?: string;
}

export interface UiInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export interface ShareTripModalProps {
  tripId: string;
  tripTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isOwner: boolean;
}

export interface SharedTripBannerProps {
  permission: SharePermission;
  label?: string | null;
  expiresAt?: string | null;
  onClaimEdit?: () => void;
  isClaiming?: boolean;
}

export interface TripCardProps {
  trip: TripRow | TripWithTree;
  stopCount?: number;
  cityCount?: number;
  budgetSummary?: BudgetSummary;
  onOpen?: (tripId: string) => void;
  onEdit?: (tripId: string) => void;
  onDelete?: (tripId: string) => void;
}

export interface CitySubcardProps {
  destination: DestinationWithDays;
  isExpanded: boolean;
  onToggle: (destinationId: string) => void;
  onSelectDay: (dayId: string) => void;
  selectedDayId?: string | null;
  budgetSummary?: BudgetSummary;
  readOnly?: boolean;
}

export interface DaySubcardProps {
  day: DayWithTimeline;
  isSelected?: boolean;
  onSelectDay: (dayId: string) => void;
  readOnly?: boolean;
}

export interface TripHierarchyProps {
  trip: TripWithTree;
  selectedDayId: string | null;
  onSelectDay: (dayId: string) => void;
  readOnly?: boolean;
}

export interface BreadcrumbNavProps {
  tripTitle: string;
  destinationName?: string | null;
  dayTitle?: string | null;
  onNavigateTrip?: () => void;
  onNavigateDestination?: () => void;
}

export interface DayTimelineStudioProps {
  trip: TripWithTree;
  day: DayWithTimeline;
  readOnly?: boolean;
  onUpdateDayTitle?: (dayId: string, title: string) => void;
  onAutoCascadeTimes?: (dayId: string) => void;
  onUpdateItem?: (
    itemId: string,
    patch: Partial<TimelineItemWithBlock>
  ) => void;
  onRemoveFromDay?: (itemId: string) => void;
  onMoveToDay?: (itemId: string, targetDayId: string) => void;
  onEditBlock?: (block: PlaceBlock) => void;
  onUpdateTransit?: (
    segmentId: string,
    patch: Partial<TransitSegment>
  ) => void;
  onReestimateTransit?: (segment: TransitSegment) => Promise<TransitEstimateResult | void>;
  photosByBlockId?: Record<string, TripPhoto[]>;
  onSplitBlockCost?: (block: PlaceBlock) => void;
  onSplitTransitCost?: (
    segment: TransitSegment,
    fromBlock: PlaceBlock,
    toBlock: PlaceBlock
  ) => void;
  onOpenPhotoGallery?: (photoId?: string) => void;
  onQuickUploadPhoto?: (block: PlaceBlock) => void;
}

export interface TimeGutterProps {
  items: TimelineItemWithBlock[];
  overlaps: TimeOverlap[];
}

export interface TimelineBlockCardProps {
  item: TimelineItemWithBlock;
  index: number;
  overlapMinutes?: number;
  readOnly?: boolean;
  availableDays?: Array<{ id: string; title: string; day_number: number }>;
  onHoverChange?: (blockId: string | null) => void;
  onFocusOnMap?: (blockId: string) => void;
  onUpdateItem?: (
    itemId: string,
    patch: Partial<TimelineItemWithBlock>
  ) => void;
  onReturnToVault?: (itemId: string) => void;
  onMoveToDay?: (itemId: string, targetDayId: string) => void;
  onEditBlock?: (block: PlaceBlock) => void;
  photos?: TripPhoto[];
  onSplitCost?: (block: PlaceBlock) => void;
  onOpenPhotoGallery?: (photoId?: string) => void;
  onQuickUploadPhoto?: (block: PlaceBlock) => void;
}

export interface TransitConnectorProps {
  segment: TransitSegment;
  fromBlock: PlaceBlock;
  toBlock: PlaceBlock;
  readOnly?: boolean;
  onUpdateSegment?: (
    segmentId: string,
    patch: Partial<TransitSegment>
  ) => void;
  onReestimate?: (segment: TransitSegment) => Promise<void>;
  onSplitCost?: (
    segment: TransitSegment,
    fromBlock: PlaceBlock,
    toBlock: PlaceBlock
  ) => void;
}

export interface ItineraryMapProps {
  dayItems: TimelineItemWithBlock[];
  transitSegments: TransitSegment[];
  vaultBlocks?: PlaceBlock[];
  hoveredBlockId?: string | null;
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
  onHoverBlock?: (blockId: string | null) => void;
  className?: string;
}

export interface PlaceVaultDrawerProps {
  tripId: string;
  destinations: DestinationWithDays[];
  blocks: PlaceBlock[];
  scheduledBlockIds: Set<string>;
  activeDestinationId?: string | null;
  readOnly?: boolean;
  onAddToActiveDay?: (block: PlaceBlock) => void;
  onEditBlock?: (block: PlaceBlock) => void;
  onDeleteBlock?: (blockId: string) => void;
  onOpenIngest?: () => void;
}

export interface QuickIngestBarProps {
  tripId: string;
  destinations: DestinationWithDays[];
  defaultDestinationId?: string | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaveDrafts: (drafts: IngestedPlaceDraft[], destinationId: string | null) => Promise<void>;
  onSelectGeocode?: (result: GeocodeResult, destinationId: string | null) => Promise<void>;
}

export interface BlockEditorModalProps {
  block: PlaceBlock | null;
  destinations: DestinationWithDays[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (blockId: string, patch: Partial<PlaceBlock>) => Promise<void>;
  tripId?: string;
  photos?: TripPhoto[];
  onOpenPhotoGallery?: (photoId?: string) => void;
  onPhotosUploaded?: (photos: TripPhoto[]) => void;
}

export interface SourceLinksListProps {
  links: SourceLink[];
  editable?: boolean;
  onChange?: (links: SourceLink[]) => void;
}

export interface TripMembersBarProps {
  tripId: string;
  members: TripMember[];
  readOnly?: boolean;
  onMembersChanged?: () => void;
}

export interface ExpenseSplitModalProps {
  tripId: string;
  baseCurrency: string;
  members: TripMember[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValues?: {
    title?: string;
    amountMinor?: number;
    currency?: string;
    category?: TripExpenseWithSplits["category"];
    dayId?: string | null;
    placeBlockId?: string | null;
    transitSegmentId?: string | null;
  };
  editingExpense?: TripExpenseWithSplits | null;
  onSaved?: () => void;
}

export interface TripSplitsViewProps {
  tripId: string;
  baseCurrency: string;
  members: TripMember[];
  expenses: TripExpenseWithSplits[];
  readOnly?: boolean;
  onRefresh?: () => void;
}

export interface CloudConnectCardProps {
  status?: CloudConnectionSummary | null;
  onStatusChanged?: () => void;
}

export interface PlacePhotoUploaderProps {
  tripId: string;
  destinationId?: string | null;
  dayId?: string | null;
  placeBlockId?: string | null;
  folderPathLabel?: string;
  onUploaded?: (photos: TripPhoto[]) => void;
}

export interface PlacePhotoStripProps {
  photos: TripPhoto[];
  readOnly?: boolean;
  shareToken?: string;
  onOpenGallery?: (photoId?: string) => void;
  onQuickUpload?: () => void;
}

export interface TripPhotoGalleryProps {
  tripId: string;
  destinations: DestinationWithDays[];
  placeBlocks: PlaceBlock[];
  photos: TripPhoto[];
  readOnly?: boolean;
  shareToken?: string;
  onPhotosChanged?: () => void;
  onJumpToBlock?: (placeBlockId: string, dayId?: string | null) => void;
}

export type {
  CloudConnectionSummary,
  ShareLinkSummary,
  CollaboratorSummary,
  SharedTripSnapshot,
  TransitMode,
  TripExpenseWithSplits,
  TripMember,
  TripPhoto,
};
