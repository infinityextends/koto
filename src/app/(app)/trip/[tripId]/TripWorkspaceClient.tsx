"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  CloudConnectionSummary,
  DayWithTimeline,
  GeocodeResult,
  IngestedPlaceDraft,
  PlaceBlock,
  TimelineItemWithBlock,
  TransitEstimateResult,
  TransitSegment,
  TripExpenseWithSplits,
  TripMember,
  TripPhoto,
  TripWithTree,
} from "@/types/domain";
import type { ExpenseSplitModalProps } from "@/types/contracts";
import {
  cascadeScheduleTimes,
  generateSortKeyBetween,
  reconcileTransitSegments,
  sortBySortKey,
} from "@/lib/domain/timelineEngine";
import { exportTripToMarkdown } from "@/lib/domain/exportEngine";
import { normalizeCurrency, toMinorUnits } from "@/lib/domain/splitEngine";
import { WORLD_CURRENCIES } from "@/lib/domain/currencies";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { useHistoryStore } from "@/stores/historyStore";
import { BreadcrumbNav, TripHierarchy } from "@/components/hierarchy";
import { ShareTripModal } from "@/components/sharing";
import {
  ExpenseSplitModal,
  TripMembersBar,
  TripSplitsView,
} from "@/components/splits";
import { CloudConnectCard } from "@/components/photos/CloudConnectCard";
import { PlacePhotoUploader } from "@/components/photos/PlacePhotoUploader";
import { TripPhotoGallery } from "@/components/photos/TripPhotoGallery";
import {
  DayTimeline,
  DayTimelineDragOverlay,
} from "@/components/timeline/DayTimeline";
import { PlaceVaultDrawer } from "@/components/vault/PlaceVaultDrawer";
import { QuickIngestBar } from "@/components/vault/QuickIngestBar";
import { BlockEditorModal } from "@/components/vault/BlockEditorModal";
import { DynamicItineraryMap } from "@/components/map/DynamicItineraryMap";
import { Button, Dialog, Input, Select, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/Toast";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function TripWorkspaceClient({
  initialTrip,
  initialMembers = [],
  initialExpenses = [],
  initialPhotos = [],
  initialCloudStatus = null,
}: {
  initialTrip: TripWithTree;
  initialMembers?: TripMember[];
  initialExpenses?: TripExpenseWithSplits[];
  initialPhotos?: TripPhoto[];
  initialCloudStatus?: CloudConnectionSummary | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["trip", initialTrip.id], [initialTrip.id]);

  const { data: trip = initialTrip } = useQuery<TripWithTree>({
    queryKey,
    initialData: initialTrip,
    queryFn: async () => {
      const res = await fetch(`/api/trips/${initialTrip.id}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to refresh trip");
      const json = (await res.json()) as { trip?: TripWithTree } | TripWithTree;
      return "trip" in json && json.trip ? json.trip : (json as TripWithTree);
    },
    staleTime: 60 * 1000,
  });

  const readOnly = trip.role === "viewer";
  const isOwner = trip.role === "owner" || trip.role === undefined;

  // Stores
  const activeDayId = useWorkspaceStore((s) => s.activeDayId);
  const setActiveDayId = useWorkspaceStore((s) => s.setActiveDayId);
  const expandedCityIds = useWorkspaceStore((s) => s.expandedCityIds);
  const toggleCityExpanded = useWorkspaceStore((s) => s.toggleCityExpanded);
  const expandCities = useWorkspaceStore((s) => s.expandCities);
  const rightDrawerTab = useWorkspaceStore((s) => s.rightDrawerTab);
  const setRightDrawerTab = useWorkspaceStore((s) => s.setRightDrawerTab);
  const hoveredBlockId = useWorkspaceStore((s) => s.hoveredBlockId);
  const setHoveredBlockId = useWorkspaceStore((s) => s.setHoveredBlockId);
  const selectedBlockId = useWorkspaceStore((s) => s.selectedBlockId);
  const setSelectedBlockId = useWorkspaceStore((s) => s.setSelectedBlockId);
  const mobileSheetOpen = useWorkspaceStore((s) => s.mobileSheetOpen);
  const setMobileSheetOpen = useWorkspaceStore((s) => s.setMobileSheetOpen);
  const mobileSheetTab = useWorkspaceStore((s) => s.mobileSheetTab);
  const setMobileSheetTab = useWorkspaceStore((s) => s.setMobileSheetTab);

  const pastCount = useHistoryStore((s) => s.past.length);
  const futureCount = useHistoryStore((s) => s.future.length);
  const pushCommand = useHistoryStore((s) => s.pushCommand);
  const undo = useHistoryStore((s) => s.undo);
  const redo = useHistoryStore((s) => s.redo);

  // Local UI state
  const [workspaceTab, setWorkspaceTab] = useState<
    "itinerary" | "splits" | "photos"
  >("itinerary");
  const [ingestOpen, setIngestOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<PlaceBlock | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [splitInitialValues, setSplitInitialValues] =
    useState<ExpenseSplitModalProps["initialValues"]>(undefined);
  const [uploadPhotoBlock, setUploadPhotoBlock] = useState<PlaceBlock | null>(
    null
  );

  // v2 queries & state: Members, Expenses, Photos, Cloud Status
  const { data: members = initialMembers } = useQuery<TripMember[]>({
    queryKey: ["trip-members", trip.id],
    initialData: initialMembers,
    queryFn: async () => {
      const res = await fetch(`/api/trips/${trip.id}/members`, {
        cache: "no-store",
      });
      if (!res.ok) return initialMembers;
      const json = (await res.json()) as { members?: TripMember[] };
      return json.members ?? [];
    },
    staleTime: 30 * 1000,
  });

  const { data: expenses = initialExpenses } = useQuery<TripExpenseWithSplits[]>({
    queryKey: ["trip-expenses", trip.id],
    initialData: initialExpenses,
    queryFn: async () => {
      const res = await fetch(`/api/trips/${trip.id}/expenses`, {
        cache: "no-store",
      });
      if (!res.ok) return initialExpenses;
      const json = (await res.json()) as {
        expenses?: TripExpenseWithSplits[];
      };
      return json.expenses ?? [];
    },
    staleTime: 30 * 1000,
  });

  const [photos, setPhotos] = useState<TripPhoto[]>(initialPhotos);
  const [prevInitialPhotos, setPrevInitialPhotos] = useState(initialPhotos);
  if (initialPhotos !== prevInitialPhotos) {
    setPrevInitialPhotos(initialPhotos);
    setPhotos(initialPhotos);
  }

  const { data: cloudStatus = initialCloudStatus } =
    useQuery<CloudConnectionSummary | null>({
      queryKey: ["cloud-google-status"],
      initialData: initialCloudStatus,
      queryFn: async () => {
        const res = await fetch("/api/cloud/google/status", {
          cache: "no-store",
        });
        if (!res.ok) return null;
        return (await res.json()) as CloudConnectionSummary;
      },
      staleTime: 60 * 1000,
    });

  const photosByBlockId = useMemo(() => {
    const map: Record<string, TripPhoto[]> = {};
    for (const p of photos) {
      if (!p.place_block_id) continue;
      if (!map[p.place_block_id]) map[p.place_block_id] = [];
      map[p.place_block_id].push(p);
    }
    return map;
  }, [photos]);

  const activeMemberCount = useMemo(
    () => members.filter((m) => m.is_active).length,
    [members]
  );

  const handleOpenSplitForBlock = useCallback(
    (block: PlaceBlock) => {
      const currency = normalizeCurrency(
        block.cost_currency || trip.default_currency
      );
      const amountMinor =
        block.cost_amount && block.cost_amount > 0
          ? toMinorUnits(block.cost_amount, currency)
          : undefined;
      setSplitInitialValues({
        title: block.title,
        amountMinor,
        currency,
        category:
          block.category === "food" ||
          block.category === "cafe" ||
          block.category === "stay" ||
          block.category === "transit" ||
          block.category === "sightseeing" ||
          block.category === "shopping" ||
          block.category === "activity"
            ? block.category
            : "other",
        dayId: activeDayId,
        placeBlockId: block.id,
      });
      setSplitModalOpen(true);
    },
    [activeDayId, trip.default_currency]
  );

  const handleOpenSplitForTransit = useCallback(
    (segment: TransitSegment, fromBlock: PlaceBlock, toBlock: PlaceBlock) => {
      const currency = normalizeCurrency(
        segment.cost_currency || trip.default_currency
      );
      const amountMinor =
        segment.cost_amount && segment.cost_amount > 0
          ? toMinorUnits(segment.cost_amount, currency)
          : undefined;
      setSplitInitialValues({
        title:
          segment.line_name?.trim() ||
          `${fromBlock.title} → ${toBlock.title}`,
        amountMinor,
        currency,
        category: "transit",
        dayId: segment.day_id,
        transitSegmentId: segment.id.startsWith("pending-")
          ? null
          : segment.id,
      });
      setSplitModalOpen(true);
    },
    [trip.default_currency]
  );

  // Edit Trip / City / Day modal state
  const [tripEditOpen, setTripEditOpen] = useState(false);
  const [tripSaving, setTripSaving] = useState(false);
  const [tripTitleDraft, setTripTitleDraft] = useState(trip.title);
  const [tripSubtitleDraft, setTripSubtitleDraft] = useState(trip.subtitle ?? "");
  const [tripEmojiDraft, setTripEmojiDraft] = useState(trip.cover_emoji || "✦");
  const [tripCountryDraft, setTripCountryDraft] = useState(trip.country_code ?? "");
  const [tripCurrencyDraft, setTripCurrencyDraft] = useState(trip.default_currency || "USD");
  const [tripStartDraft, setTripStartDraft] = useState(trip.start_date ?? "");
  const [tripEndDraft, setTripEndDraft] = useState(trip.end_date ?? "");

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [editingCityId, setEditingCityId] = useState<string | null>(null);
  const [cityNameDraft, setCityNameDraft] = useState("");
  const [cityRegionDraft, setCityRegionDraft] = useState("");
  const [cityNotesDraft, setCityNotesDraft] = useState("");
  const [cityTransitDraft, setCityTransitDraft] = useState("");
  const [cityStartDraft, setCityStartDraft] = useState("");
  const [cityEndDraft, setCityEndDraft] = useState("");
  const [citySaving, setCitySaving] = useState(false);

  // Resizable & collapsible workspace panes (persisted in localStorage)
  const [tripRailCollapsed, setTripRailCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [leftRailWidth, setLeftRailWidth] = useState(224);
  const [rightPanelWidth, setRightPanelWidth] = useState(560);
  const [vaultSplitRatio, setVaultSplitRatio] = useState(0.48);
  const [rightSplitMode, setRightSplitMode] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedLeft = window.localStorage.getItem("koto-left-rail-w");
        const savedRight = window.localStorage.getItem("koto-right-panel-w");
        const savedSplit = window.localStorage.getItem("koto-vault-split");
        const savedSplitMode = window.localStorage.getItem("koto-right-split-mode");
        if (savedLeft) {
          const v = Number(savedLeft);
          if (Number.isFinite(v)) setLeftRailWidth(Math.min(420, Math.max(180, v)));
        }
        if (savedRight) {
          const v = Number(savedRight);
          if (Number.isFinite(v)) setRightPanelWidth(Math.min(880, Math.max(320, v)));
        } else if (window.innerWidth >= 1440) {
          setRightPanelWidth(560);
        } else if (window.innerWidth < 1280) {
          setRightPanelWidth(380);
          setRightSplitMode(false);
        }
        if (savedSplit) {
          const v = Number(savedSplit);
          if (Number.isFinite(v)) setVaultSplitRatio(Math.min(0.7, Math.max(0.3, v)));
        }
        if (savedSplitMode !== null) {
          setRightSplitMode(savedSplitMode === "true");
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const startPanelResize = useCallback(
    (
      e: React.PointerEvent<HTMLDivElement>,
      side: "left" | "right" | "split",
      containerEl?: HTMLElement | null
    ) => {
      e.preventDefault();
      const startX = e.clientX;
      const startLeft = leftRailWidth;
      const startRight = rightPanelWidth;
      const startSplit = vaultSplitRatio;
      const splitContainerWidth = containerEl?.getBoundingClientRect().width ?? 680;

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        if (side === "left") {
          const next = Math.min(420, Math.max(180, startLeft + dx));
          setLeftRailWidth(next);
          try {
            window.localStorage.setItem("koto-left-rail-w", String(Math.round(next)));
          } catch {}
        } else if (side === "right") {
          const next = Math.min(880, Math.max(320, startRight - dx));
          setRightPanelWidth(next);
          try {
            window.localStorage.setItem("koto-right-panel-w", String(Math.round(next)));
          } catch {}
        } else {
          const next = Math.min(
            0.7,
            Math.max(0.3, startSplit + dx / Math.max(300, splitContainerWidth))
          );
          setVaultSplitRatio(next);
          try {
            window.localStorage.setItem("koto-vault-split", next.toFixed(3));
          } catch {}
        }
      };

      const onUp = () => {
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [leftRailWidth, rightPanelWidth, vaultSplitRatio]
  );

  // Drag state
  const [activeVaultBlock, setActiveVaultBlock] = useState<PlaceBlock | null>(
    null
  );
  const [activeTimelineItem, setActiveTimelineItem] =
    useState<TimelineItemWithBlock | null>(null);
  const [dropIndicatorIndex, setDropIndicatorIndex] = useState<number | null>(
    null
  );

  // Initialize expanded cities & default day selection
  useEffect(() => {
    const cityIds = trip.destinations.map((d) => d.id);
    if (cityIds.length > 0) {
      expandCities(cityIds);
    }
    if (!activeDayId) {
      const firstDay = trip.destinations[0]?.days[0];
      if (firstDay) setActiveDayId(firstDay.id);
    }
  }, [trip.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Global Cmd+Z / Shift+Cmd+Z Undo/Redo
  useEffect(() => {
    if (readOnly) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          void redo();
        } else {
          void undo();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [readOnly, undo, redo]);

  // Derived active destination & day
  let activeDestination: (typeof trip.destinations)[number] | null = null;
  let activeDay: (typeof trip.destinations)[number]["days"][number] | null = null;
  for (const dest of trip.destinations) {
    const found = dest.days.find((d) => d.id === activeDayId);
    if (found) {
      activeDestination = dest;
      activeDay = found;
      break;
    }
  }

  const scheduledBlockIds = useMemo(() => {
    const set = new Set<string>();
    for (const dest of trip.destinations) {
      for (const day of dest.days) {
        for (const item of day.items) {
          set.add(item.block_id);
        }
      }
    }
    return set;
  }, [trip.destinations]);

  // Optimistic trip updater helper
  const updateTripCache = useCallback(
    (updater: (prev: TripWithTree) => TripWithTree) => {
      queryClient.setQueryData<TripWithTree>(queryKey, (prev) =>
        prev ? updater(prev) : prev
      );
    },
    [queryClient, queryKey]
  );

  const updateDayInCache = useCallback(
    (dayId: string, updater: (day: DayWithTimeline) => DayWithTimeline) => {
      updateTripCache((prev) => ({
        ...prev,
        destinations: prev.destinations.map((dest) => ({
          ...dest,
          days: dest.days.map((d) => (d.id === dayId ? updater(d) : d)),
        })),
      }));
    },
    [updateTripCache]
  );

  // Estimate newly created transit segments in background
  const estimateAndPersistSegments = useCallback(
    async (
      dayId: string,
      segments: TransitSegment[],
      items: TimelineItemWithBlock[]
    ) => {
      const itemMap = new Map(items.map((it) => [it.id, it]));
      for (const seg of segments) {
        const from = itemMap.get(seg.from_item_id)?.block;
        const to = itemMap.get(seg.to_item_id)?.block;
        if (
          !from ||
          !to ||
          from.lat === null ||
          from.lng === null ||
          to.lat === null ||
          to.lng === null
        ) {
          continue;
        }
        try {
          const res = await fetch("/api/transit/estimate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fromLat: from.lat,
              fromLng: from.lng,
              toLat: to.lat,
              toLng: to.lng,
              mode: seg.mode,
              segmentId: seg.id,
            }),
          });
          if (!res.ok) continue;
          const est = (await res.json()) as TransitEstimateResult;
          updateDayInCache(dayId, (d) => ({
            ...d,
            transit_segments: d.transit_segments.map((s) =>
              s.id === seg.id
                ? {
                    ...s,
                    duration_min: est.duration_min,
                    distance_m: est.distance_m,
                    route_geojson: est.route_geojson,
                  }
                : s
            ),
          }));
        } catch {
          // Non-fatal; connector remains editable manually
        }
      }
    },
    [updateDayInCache]
  );

  // Insert Vault block into active day at targetIndex
  const insertVaultBlockAt = useCallback(
    async (block: PlaceBlock, dayId: string, targetIndex: number) => {
      const targetDay = trip.destinations
        .flatMap((d) => d.days)
        .find((d) => d.id === dayId);
      if (!targetDay) return;

      const sorted = sortBySortKey(targetDay.items);
      const clampedIdx = Math.max(0, Math.min(targetIndex, sorted.length));
      const prevKey = clampedIdx > 0 ? sorted[clampedIdx - 1].sort_key : null;
      const nextKey =
        clampedIdx < sorted.length ? sorted[clampedIdx].sort_key : null;
      const sortKey = generateSortKeyBetween(prevKey, nextKey);

      const newItemId = crypto.randomUUID();
      const newItem: TimelineItemWithBlock = {
        id: newItemId,
        trip_id: trip.id,
        day_id: dayId,
        block_id: block.id,
        sort_key: sortKey,
        start_time: null,
        duration_min: block.estimated_duration_min || 60,
        slot_notes: null,
        is_completed: false,
        created_at: new Date().toISOString(),
        block,
      };

      const prevSnapshot = targetDay;
      const nextItems = [...sorted];
      nextItems.splice(clampedIdx, 0, newItem);
      const reconciled = reconcileTransitSegments(
        nextItems,
        targetDay.transit_segments
      );

      updateDayInCache(dayId, (d) => ({
        ...d,
        items: nextItems,
        transit_segments: reconciled.segments,
      }));

      pushCommand({
        label: `Add ${block.title} to Day ${targetDay.day_number}`,
        undo: async () => {
          updateDayInCache(dayId, () => prevSnapshot);
          await fetch(`/api/timeline-items/${newItemId}`, { method: "DELETE" }).catch(
            () => undefined
          );
        },
        redo: async () => {
          updateDayInCache(dayId, (d) => ({
            ...d,
            items: nextItems,
            transit_segments: reconciled.segments,
          }));
          await fetch("/api/timeline-items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: newItemId,
              trip_id: trip.id,
              day_id: dayId,
              block_id: block.id,
              sort_key: sortKey,
              duration_min: newItem.duration_min,
            }),
          }).catch(() => undefined);
        },
      });

      try {
        await fetch("/api/timeline-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: newItemId,
            trip_id: trip.id,
            day_id: dayId,
            block_id: block.id,
            sort_key: sortKey,
            duration_min: newItem.duration_min,
          }),
        });
        if (reconciled.created.length > 0) {
          void estimateAndPersistSegments(dayId, reconciled.created, nextItems);
        }
      } catch {
        toast({
          title: "Could not save timeline stop",
          variant: "error",
        });
      }
    },
    [
      trip.destinations,
      trip.id,
      updateDayInCache,
      pushCommand,
      estimateAndPersistSegments,
    ]
  );

  // Reorder timeline items within active day
  const reorderDayItems = useCallback(
    async (dayId: string, oldIndex: number, newIndex: number) => {
      const targetDay = trip.destinations
        .flatMap((d) => d.days)
        .find((d) => d.id === dayId);
      if (!targetDay || oldIndex === newIndex) return;

      const sorted = sortBySortKey(targetDay.items);
      const moved = arrayMove(sorted, oldIndex, newIndex);
      const prevKey = newIndex > 0 ? moved[newIndex - 1].sort_key : null;
      const nextKey =
        newIndex < moved.length - 1 ? moved[newIndex + 1].sort_key : null;
      const newSortKey = generateSortKeyBetween(prevKey, nextKey);

      const updatedItems = moved.map((it, idx) =>
        idx === newIndex ? { ...it, sort_key: newSortKey } : it
      );
      const reconciled = reconcileTransitSegments(
        updatedItems,
        targetDay.transit_segments
      );
      const prevSnapshot = targetDay;

      updateDayInCache(dayId, (d) => ({
        ...d,
        items: updatedItems,
        transit_segments: reconciled.segments,
      }));

      const persistOrder = async (itemsToPersist: TimelineItemWithBlock[]) => {
        await fetch("/api/timeline-items/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trip_id: trip.id,
            day_id: dayId,
            ordered_item_ids: itemsToPersist.map((it) => it.id),
          }),
        }).catch(() => undefined);
      };

      pushCommand({
        label: `Reorder stops on Day ${targetDay.day_number}`,
        undo: async () => {
          updateDayInCache(dayId, () => prevSnapshot);
          await persistOrder(sorted);
        },
        redo: async () => {
          updateDayInCache(dayId, (d) => ({
            ...d,
            items: updatedItems,
            transit_segments: reconciled.segments,
          }));
          await persistOrder(updatedItems);
        },
      });

      await persistOrder(updatedItems);
      if (reconciled.created.length > 0) {
        void estimateAndPersistSegments(dayId, reconciled.created, updatedItems);
      }
    },
    [
      trip.destinations,
      trip.id,
      updateDayInCache,
      pushCommand,
      estimateAndPersistSegments,
    ]
  );

  // @dnd-kit Sensors & Handlers
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { type: "vault-block"; block: PlaceBlock }
      | { type: "timeline-item"; item: TimelineItemWithBlock }
      | undefined;
    if (data?.type === "vault-block") {
      setActiveVaultBlock(data.block);
      setActiveTimelineItem(null);
    } else if (data?.type === "timeline-item") {
      setActiveTimelineItem(data.item);
      setActiveVaultBlock(null);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!activeVaultBlock || !activeDay) {
      setDropIndicatorIndex(null);
      return;
    }
    const overId = event.over?.id;
    if (!overId) {
      setDropIndicatorIndex(null);
      return;
    }
    const sorted = sortBySortKey(activeDay.items);
    if (String(overId).startsWith("day-dropzone:")) {
      setDropIndicatorIndex(sorted.length);
      return;
    }
    const overIdx = sorted.findIndex((it) => it.id === overId);
    setDropIndicatorIndex(overIdx >= 0 ? overIdx : sorted.length);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const vaultBlock = activeVaultBlock;
    const timelineItem = activeTimelineItem;
    const insertIdx = dropIndicatorIndex;

    setActiveVaultBlock(null);
    setActiveTimelineItem(null);
    setDropIndicatorIndex(null);

    if (!over || !activeDay || readOnly) return;

    if (vaultBlock) {
      const sorted = sortBySortKey(activeDay.items);
      const idx = insertIdx !== null ? insertIdx : sorted.length;
      void insertVaultBlockAt(vaultBlock, activeDay.id, idx);
      return;
    }

    if (timelineItem && active.id !== over.id) {
      const sorted = sortBySortKey(activeDay.items);
      const oldIndex = sorted.findIndex((it) => it.id === active.id);
      const newIndex = sorted.findIndex((it) => it.id === over.id);
      if (oldIndex >= 0 && newIndex >= 0) {
        void reorderDayItems(activeDay.id, oldIndex, newIndex);
      }
    }
  };

  // Timeline Studio Callbacks
  const handleUpdateDayTitle = async (dayId: string, title: string) => {
    updateDayInCache(dayId, (d) => ({ ...d, title }));
    await fetch(`/api/days/${dayId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    }).catch(() => undefined);
  };

  const handleAutoCascadeTimes = async (dayId: string) => {
    const targetDay = trip.destinations
      .flatMap((d) => d.days)
      .find((d) => d.id === dayId);
    if (!targetDay) return;

    const prevItems = targetDay.items;
    const cascaded = cascadeScheduleTimes(
      targetDay.items,
      targetDay.transit_segments
    );

    updateDayInCache(dayId, (d) => ({ ...d, items: cascaded }));
    pushCommand({
      label: "Auto-cascade schedule times",
      undo: () => updateDayInCache(dayId, (d) => ({ ...d, items: prevItems })),
      redo: () => updateDayInCache(dayId, (d) => ({ ...d, items: cascaded })),
    });

    await Promise.all(
      cascaded.map((it) =>
        fetch(`/api/timeline-items/${it.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ start_time: it.start_time }),
        }).catch(() => undefined)
      )
    );
    toast({ title: "Times rippled cleanly", variant: "success" });
  };

  const handleUpdateItem = async (
    itemId: string,
    patch: Partial<TimelineItemWithBlock>
  ) => {
    if (!activeDay) return;
    updateDayInCache(activeDay.id, (d) => ({
      ...d,
      items: d.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    }));
    await fetch(`/api/timeline-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => undefined);
  };

  const handleRemoveFromDay = async (itemId: string) => {
    if (!activeDay) return;
    const prevDay = activeDay;
    const remaining = sortBySortKey(
      activeDay.items.filter((it) => it.id !== itemId)
    );
    const reconciled = reconcileTransitSegments(
      remaining,
      activeDay.transit_segments
    );

    updateDayInCache(activeDay.id, (d) => ({
      ...d,
      items: remaining,
      transit_segments: reconciled.segments,
    }));

    pushCommand({
      label: "Return stop to Vault",
      undo: () => updateDayInCache(prevDay.id, () => prevDay),
      redo: () =>
        updateDayInCache(prevDay.id, (d) => ({
          ...d,
          items: remaining,
          transit_segments: reconciled.segments,
        })),
    });

    await fetch(`/api/timeline-items/${itemId}`, { method: "DELETE" }).catch(
      () => undefined
    );
  };

  const handleMoveToDay = async (itemId: string, targetDayId: string) => {
    if (!activeDay || activeDay.id === targetDayId) return;
    const movingItem = activeDay.items.find((it) => it.id === itemId);
    const targetDay = trip.destinations
      .flatMap((d) => d.days)
      .find((d) => d.id === targetDayId);
    if (!movingItem || !targetDay) return;

    const targetSorted = sortBySortKey(targetDay.items);
    const nextSortKey = generateSortKeyBetween(
      targetSorted[targetSorted.length - 1]?.sort_key ?? null,
      null
    );

    const sourceRemaining = activeDay.items.filter((it) => it.id !== itemId);
    const sourceRec = reconcileTransitSegments(
      sourceRemaining,
      activeDay.transit_segments
    );
    const destNext = [
      ...targetSorted,
      { ...movingItem, day_id: targetDayId, sort_key: nextSortKey },
    ];
    const destRec = reconcileTransitSegments(destNext, targetDay.transit_segments);

    updateDayInCache(activeDay.id, (d) => ({
      ...d,
      items: sourceRemaining,
      transit_segments: sourceRec.segments,
    }));
    updateDayInCache(targetDayId, (d) => ({
      ...d,
      items: destNext,
      transit_segments: destRec.segments,
    }));

    await fetch(`/api/timeline-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day_id: targetDayId, sort_key: nextSortKey }),
    }).catch(() => undefined);

    toast({
      title: `Moved to Day ${targetDay.day_number}`,
      variant: "success",
    });
  };

  const handleUpdateTransit = async (
    segmentId: string,
    patch: Partial<TransitSegment>
  ) => {
    if (!activeDay) return;
    updateDayInCache(activeDay.id, (d) => ({
      ...d,
      transit_segments: d.transit_segments.map((s) =>
        s.id === segmentId ? { ...s, ...patch } : s
      ),
    }));
    await fetch(`/api/transit/${segmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => undefined);
  };

  const handleReestimateTransit = async (
    segment: TransitSegment
  ): Promise<TransitEstimateResult | void> => {
    if (!activeDay) return;
    const from = activeDay.items.find((it) => it.id === segment.from_item_id)
      ?.block;
    const to = activeDay.items.find((it) => it.id === segment.to_item_id)
      ?.block;
    if (
      !from ||
      !to ||
      from.lat === null ||
      from.lng === null ||
      to.lat === null ||
      to.lng === null
    ) {
      toast({
        title: "Missing coordinates",
        description: "Add locations to both stops to estimate the route.",
        variant: "error",
      });
      return;
    }

    const res = await fetch("/api/transit/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromLat: from.lat,
        fromLng: from.lng,
        toLat: to.lat,
        toLng: to.lng,
        mode: segment.mode,
        segmentId: segment.id,
      }),
    });
    if (!res.ok) return;
    const est = (await res.json()) as TransitEstimateResult;
    updateDayInCache(activeDay.id, (d) => ({
      ...d,
      transit_segments: d.transit_segments.map((s) =>
        s.id === segment.id
          ? {
              ...s,
              duration_min: est.duration_min,
              distance_m: est.distance_m,
              route_geojson: est.route_geojson,
            }
          : s
      ),
    }));
    return est;
  };

  // Vault & Ingest Handlers
  const handleSaveDrafts = async (
    drafts: IngestedPlaceDraft[],
    destinationId: string | null
  ) => {
    const createdBlocks: PlaceBlock[] = [];
    for (const draft of drafts) {
      const payload = {
        trip_id: trip.id,
        destination_id: destinationId,
        title: draft.title,
        category: draft.category,
        address: draft.address ?? null,
        lat: draft.lat ?? null,
        lng: draft.lng ?? null,
        google_maps_url: draft.google_maps_url ?? null,
        cover_image_url: draft.cover_image_url ?? null,
        estimated_duration_min: draft.estimated_duration_min || 60,
        cost_currency: trip.default_currency || "USD",
        source_links: draft.source_links ?? [],
        tags: draft.tags ?? [],
        notes: draft.notes ?? null,
      };
      const res = await fetch("/api/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = (await res.json()) as { block?: PlaceBlock } | PlaceBlock;
        const block = "block" in json && json.block ? json.block : (json as PlaceBlock);
        createdBlocks.push(block);
      }
    }

    if (createdBlocks.length > 0) {
      updateTripCache((prev) => ({
        ...prev,
        place_blocks: [...createdBlocks, ...prev.place_blocks],
      }));
      toast({
        title: `Added ${createdBlocks.length} ${
          createdBlocks.length === 1 ? "place" : "places"
        } to Vault`,
        variant: "success",
      });
    }
  };

  const handleSelectGeocode = async (
    result: GeocodeResult,
    destinationId: string | null
  ) => {
    await handleSaveDrafts(
      [
        {
          title: result.name,
          category: result.category ?? "other",
          address: result.address ?? result.display_name,
          lat: result.lat,
          lng: result.lng,
          google_maps_url:
            result.google_maps_url ??
            `https://www.google.com/maps/search/?api=1&query=${result.lat},${result.lng}`,
          estimated_duration_min: 60,
          source_links: [],
          tags: [],
        },
      ],
      destinationId
    );
  };

  const handleSaveEditedBlock = async (
    blockId: string,
    patch: Partial<PlaceBlock>
  ) => {
    updateTripCache((prev) => ({
      ...prev,
      place_blocks: prev.place_blocks.map((b) =>
        b.id === blockId ? { ...b, ...patch } : b
      ),
      destinations: prev.destinations.map((dest) => ({
        ...dest,
        days: dest.days.map((day) => ({
          ...day,
          items: day.items.map((it) =>
            it.block_id === blockId
              ? { ...it, block: { ...it.block, ...patch } }
              : it
          ),
        })),
      })),
    }));

    const res = await fetch(`/api/blocks/${blockId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      throw new Error("Failed to save place changes");
    }
    toast({ title: "Place updated", variant: "success" });
  };

  const handleDeleteBlock = async (blockId: string) => {
    updateTripCache((prev) => ({
      ...prev,
      place_blocks: prev.place_blocks.filter((b) => b.id !== blockId),
      destinations: prev.destinations.map((dest) => ({
        ...dest,
        days: dest.days.map((day) => {
          const remaining = day.items.filter((it) => it.block_id !== blockId);
          const rec = reconcileTransitSegments(remaining, day.transit_segments);
          return {
            ...day,
            items: remaining,
            transit_segments: rec.segments,
          };
        }),
      })),
    }));

    await fetch(`/api/blocks/${blockId}`, { method: "DELETE" }).catch(
      () => undefined
    );
    toast({ title: "Removed from Vault", variant: "success" });
  };

  const handleExportMarkdown = () => {
    const md = exportTripToMarkdown(trip);
    const slug = trip.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(`${slug || "koto-trip"}.md`, md, "text/markdown");
    setExportOpen(false);
  };

  const handleExportJson = () => {
    const slug = trip.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(
      `${slug || "koto-trip"}.json`,
      JSON.stringify(trip, null, 2),
      "application/json"
    );
    setExportOpen(false);
  };

  const openTripEdit = () => {
    setTripTitleDraft(trip.title);
    setTripSubtitleDraft(trip.subtitle ?? "");
    setTripEmojiDraft(trip.cover_emoji || "✦");
    setTripCountryDraft(trip.country_code ?? "");
    setTripCurrencyDraft(trip.default_currency || "USD");
    setTripStartDraft(trip.start_date ?? "");
    setTripEndDraft(trip.end_date ?? "");
    setTripEditOpen(true);
  };

  const handleSaveTripDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripTitleDraft.trim()) return;
    setTripSaving(true);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(trip.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: tripTitleDraft.trim(),
          subtitle: tripSubtitleDraft.trim() || null,
          cover_emoji: tripEmojiDraft.trim() || "✦",
          country_code: tripCountryDraft.trim().toUpperCase() || null,
          default_currency: tripCurrencyDraft || "USD",
          start_date: tripStartDraft || null,
          end_date: tripEndDraft || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to update trip");
      const json = (await res.json()) as { trip: TripWithTree };
      updateTripCache((prev) => ({
        ...prev,
        ...json.trip,
      }));
      setTripEditOpen(false);
      toast({ title: "Trip details updated", variant: "success" });
    } catch {
      toast({ title: "Could not update trip", variant: "error" });
    } finally {
      setTripSaving(false);
    }
  };

  const openAddCity = () => {
    setEditingCityId(null);
    setCityNameDraft("");
    setCityRegionDraft("");
    setCityNotesDraft("");
    setCityTransitDraft("");
    setCityStartDraft("");
    setCityEndDraft("");
    setCityModalOpen(true);
  };

  const openEditCity = (destId: string) => {
    const dest = trip.destinations.find((d) => d.id === destId);
    if (!dest) return;
    setEditingCityId(dest.id);
    setCityNameDraft(dest.name);
    setCityRegionDraft(dest.region ?? "");
    setCityNotesDraft(dest.notes ?? "");
    setCityTransitDraft(dest.arrival_transit_summary ?? "");
    setCityStartDraft(dest.start_date ?? "");
    setCityEndDraft(dest.end_date ?? "");
    setCityModalOpen(true);
  };

  const handleSaveCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityNameDraft.trim()) return;
    setCitySaving(true);
    try {
      if (editingCityId) {
        const res = await fetch(
          `/api/destinations/${encodeURIComponent(editingCityId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: cityNameDraft.trim(),
              region: cityRegionDraft.trim() || null,
              notes: cityNotesDraft.trim() || null,
              arrival_transit_summary: cityTransitDraft.trim() || null,
              start_date: cityStartDraft || null,
              end_date: cityEndDraft || null,
            }),
          }
        );
        if (!res.ok) throw new Error("Failed to update city");
        const json = (await res.json()) as {
          destination: TripWithTree["destinations"][number];
        };
        updateTripCache((prev) => ({
          ...prev,
          destinations: prev.destinations.map((d) =>
            d.id === editingCityId ? { ...d, ...json.destination } : d
          ),
        }));
        toast({ title: "City updated", variant: "success" });
      } else {
        const lastKey =
          trip.destinations[trip.destinations.length - 1]?.sort_key ?? null;
        const sortKey = generateSortKeyBetween(lastKey, null);
        const res = await fetch("/api/destinations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trip_id: trip.id,
            name: cityNameDraft.trim(),
            region: cityRegionDraft.trim() || null,
            notes: cityNotesDraft.trim() || null,
            arrival_transit_summary: cityTransitDraft.trim() || null,
            start_date: cityStartDraft || null,
            end_date: cityEndDraft || null,
            sort_key: sortKey,
          }),
        });
        if (!res.ok) throw new Error("Failed to add city");
        const json = (await res.json()) as {
          destination: TripWithTree["destinations"][number];
        };
        const newDest = { ...json.destination, days: [] };
        updateTripCache((prev) => ({
          ...prev,
          destinations: [...prev.destinations, newDest],
        }));
        expandCities([...trip.destinations.map((d) => d.id), newDest.id]);
        toast({ title: `Added ${newDest.name}`, variant: "success" });
      }
      setCityModalOpen(false);
    } catch {
      toast({ title: "Could not save city", variant: "error" });
    } finally {
      setCitySaving(false);
    }
  };

  const handleDeleteCity = async (destId: string) => {
    try {
      const res = await fetch(
        `/api/destinations/${encodeURIComponent(destId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete city");
      updateTripCache((prev) => ({
        ...prev,
        destinations: prev.destinations.filter((d) => d.id !== destId),
      }));
      if (activeDestination?.id === destId) {
        setActiveDayId(null);
      }
      setCityModalOpen(false);
      toast({ title: "City removed", variant: "success" });
    } catch {
      toast({ title: "Could not remove city", variant: "error" });
    }
  };

  const handleAddDay = async (destId: string) => {
    const dest = trip.destinations.find((d) => d.id === destId);
    if (!dest) return;
    const allDays = trip.destinations.flatMap((d) => d.days);
    const nextDayNum =
      allDays.reduce((max, d) => Math.max(max, d.day_number), 0) + 1;
    const lastKey = dest.days[dest.days.length - 1]?.sort_key ?? null;
    const sortKey = generateSortKeyBetween(lastKey, null);

    try {
      const res = await fetch("/api/days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trip_id: trip.id,
          destination_id: destId,
          day_number: nextDayNum,
          title: `Day ${nextDayNum} in ${dest.name}`,
          sort_key: sortKey,
        }),
      });
      if (!res.ok) throw new Error("Failed to add day");
      const json = (await res.json()) as { day: DayWithTimeline };
      const newDay: DayWithTimeline = {
        ...json.day,
        items: [],
        transit_segments: [],
      };
      updateTripCache((prev) => ({
        ...prev,
        destinations: prev.destinations.map((d) =>
          d.id === destId ? { ...d, days: [...d.days, newDay] } : d
        ),
      }));
      setActiveDayId(newDay.id);
      toast({ title: `Added Day ${nextDayNum}`, variant: "success" });
    } catch {
      toast({ title: "Could not add day", variant: "error" });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100vh-3.5rem)] flex-col bg-[#FAF9F5]">
        {/* Workspace Sub-header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E4DA] bg-[#FAF9F5] px-4 py-2.5 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setTripRailCollapsed((v) => !v)}
              aria-label={tripRailCollapsed ? "Show trip outline" : "Hide trip outline"}
              title={tripRailCollapsed ? "Show trip outline" : "Hide trip outline"}
              className="hidden lg:inline-flex rounded-full p-1.5 text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            >
              {tripRailCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>

            <BreadcrumbNav
              tripTitle={trip.title}
              destinationName={activeDestination?.name ?? null}
              dayTitle={
                activeDay ? `Day ${activeDay.day_number}: ${activeDay.title}` : null
              }
              onNavigateTrip={() => setActiveDayId(null)}
              onNavigateDestination={() => setActiveDayId(null)}
            />
          </div>

          <div className="flex items-center gap-2">
            {!readOnly && (
              <button
                type="button"
                onClick={() => setIngestOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C96442] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434]"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Quick Ingest</span>
                <span className="hidden md:inline rounded bg-[#FFFFFF]/20 px-1 py-0.5 font-tabular text-[10px]">
                  ⌘K
                </span>
              </button>
            )}

            {/* Export dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
              >
                <Download className="h-3.5 w-3.5 text-[#5C5952]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Export</span>
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-2xl border border-[#DDD8CC] bg-[#FFFFFF] py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#1F1E1C] hover:bg-[#EFECE3]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#5C5952]" />
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#1F1E1C] hover:bg-[#EFECE3]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#5C5952]" />
                    JSON (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#1F1E1C] hover:bg-[#EFECE3]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#5C5952]" />
                    Print Itinerary
                  </button>
                </div>
              )}
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={openTripEdit}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
                title="Edit trip title, dates & currency"
              >
                <Pencil className="h-3.5 w-3.5 text-[#5C5952]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Edit Trip</span>
              </button>
            )}

            {isOwner && (
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
              >
                <Share2 className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Share</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setRightPanelCollapsed((v) => !v)}
              aria-label={rightPanelCollapsed ? "Show Place Vault & Map" : "Hide Place Vault & Map"}
              title={rightPanelCollapsed ? "Show Place Vault & Map" : "Hide Place Vault & Map"}
              className="hidden lg:inline-flex rounded-full p-1.5 text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            >
              {rightPanelCollapsed ? (
                <PanelRightOpen className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <PanelRightClose className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {/* v2 Editorial Workspace Switcher + Trip Members Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E4DA] bg-[#F7F5EF] px-4 py-2 no-print">
          <div
            role="tablist"
            aria-label="Trip workspace sections"
            className="inline-flex max-w-full overflow-x-auto items-center gap-1 rounded-full border border-[#E8E4DA] bg-[#FAF9F5] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "itinerary"}
              onClick={() => setWorkspaceTab("itinerary")}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-xs font-medium transition-colors ${
                workspaceTab === "itinerary"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
              <span>Itinerary</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "splits"}
              onClick={() => setWorkspaceTab("splits")}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-xs font-medium transition-colors ${
                workspaceTab === "splits"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              <Receipt className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
              <span className="sm:hidden">Splits</span>
              <span className="hidden sm:inline">Expenses &amp; Splits</span>
              <span className="rounded-full bg-[#F9EAE4] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#B55434]">
                {activeMemberCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "photos"}
              onClick={() => setWorkspaceTab("photos")}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-xs font-medium transition-colors ${
                workspaceTab === "photos"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
              <span>Photos</span>
              <span className="rounded-full bg-[#EFECE3] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#5C5952]">
                {photos.length}
              </span>
              <span
                title={
                  cloudStatus?.status === "verified"
                    ? "Google Drive verified"
                    : "Google Drive not connected"
                }
                className={`h-1.5 w-1.5 rounded-full ${
                  cloudStatus?.status === "verified"
                    ? "bg-[#38664D]"
                    : "bg-[#C9C3B5]"
                }`}
              />
            </button>
          </div>

          <TripMembersBar
            tripId={trip.id}
            members={members}
            readOnly={readOnly}
            onMembersChanged={() =>
              void queryClient.invalidateQueries({
                queryKey: ["trip-members", trip.id],
              })
            }
          />
        </div>

        {workspaceTab === "splits" ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-5xl">
              <TripSplitsView
                tripId={trip.id}
                baseCurrency={trip.default_currency}
                members={members}
                expenses={expenses}
                readOnly={readOnly}
                onRefresh={() =>
                  void queryClient.invalidateQueries({
                    queryKey: ["trip-expenses", trip.id],
                  })
                }
              />
            </div>
          </div>
        ) : workspaceTab === "photos" ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-6xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E4DA] bg-[#FFFFFF] px-4 py-3">
                <div className="flex items-center gap-2.5 text-xs text-[#5C5952]">
                  <HardDrive className="h-4 w-4 text-[#C96442]" strokeWidth={1.5} />
                  <span>
                    {cloudStatus?.connected
                      ? `Google Drive connected (${cloudStatus.accountEmail ?? "verified"})`
                      : "Connect your personal Google Drive to upload & sync trip photos"}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setCloudModalOpen(true)}
                >
                  Cloud &amp; Storage
                </Button>
              </div>

              <TripPhotoGallery
                tripId={trip.id}
                destinations={trip.destinations}
                placeBlocks={trip.place_blocks}
                photos={photos}
                readOnly={readOnly}
                onPhotosChanged={() => router.refresh()}
                onJumpToBlock={(placeBlockId, dayId) => {
                  if (dayId) {
                    setActiveDayId(dayId);
                  }
                  setSelectedBlockId(placeBlockId);
                  setWorkspaceTab("itinerary");
                }}
              />
            </div>
          </div>
        ) : (
        <>
        {/* 3-Pane Adaptive & Resizable Workspace */}
        <div className="flex min-h-0 flex-1 lg:overflow-hidden">
          {/* Left Pane: Collapsible Country -> City -> Day Tree Rail */}
          {!tripRailCollapsed && (
            <>
              <aside
                style={{ width: `${leftRailWidth}px` }}
                className="hidden lg:flex shrink-0 flex-col border-r border-[#E8E4DA] bg-[#F4F2EC] overflow-y-auto p-3 no-print"
              >
              <button
                type="button"
                onClick={() => setActiveDayId(null)}
                className={`mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                  activeDayId === null
                    ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs border border-[#E8E4DA]"
                    : "text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
                Trip Overview
              </button>

              <div className="space-y-2">
                {trip.destinations.map((dest) => {
                  const isExp = expandedCityIds[dest.id] ?? true;
                  return (
                    <div key={dest.id} className="space-y-1">
                      <div className="group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 hover:bg-[#EFECE3]">
                        <button
                          type="button"
                          onClick={() => toggleCityExpanded(dest.id)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold text-[#1F1E1C]"
                        >
                          {isExp ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8C887E]" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8C887E]" />
                          )}
                          <span className="truncate">{dest.name}</span>
                        </button>
                        {!readOnly && (
                          <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => openEditCity(dest.id)}
                              title={`Edit ${dest.name}`}
                              aria-label={`Edit ${dest.name}`}
                              className="rounded p-1 text-[#8C887E] hover:bg-[#FFFFFF] hover:text-[#1F1E1C]"
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAddDay(dest.id)}
                              title={`Add day to ${dest.name}`}
                              aria-label={`Add day to ${dest.name}`}
                              className="rounded p-1 text-[#8C887E] hover:bg-[#FFFFFF] hover:text-[#C96442]"
                            >
                              <Plus className="h-3 w-3" strokeWidth={1.5} />
                            </button>
                          </div>
                        )}
                      </div>

                      {isExp && (
                        <div className="ml-2.5 space-y-0.5 border-l border-[#DDD8CC] pl-2.5">
                          {dest.days.map((day) => {
                            const selected = day.id === activeDayId;
                            return (
                              <button
                                key={day.id}
                                type="button"
                                onClick={() => setActiveDayId(day.id)}
                                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                                  selected
                                    ? "bg-[#F9EAE4] font-medium text-[#C96442]"
                                    : "text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                                }`}
                              >
                                <span className="truncate">
                                  Day {day.day_number} · {day.title}
                                </span>
                                <span className="font-tabular ml-1 text-[10px] text-[#8C887E]">
                                  {day.items.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!readOnly && (
                  <button
                    type="button"
                    onClick={openAddCity}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#DDD8CC] px-3 py-2 text-xs font-medium text-[#5C5952] transition-colors hover:border-[#C96442] hover:bg-[#FFFFFF] hover:text-[#C96442]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Add City / Destination
                  </button>
                )}
              </div>
            </aside>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize trip outline panel"
                onPointerDown={(e) => startPanelResize(e, "left")}
                className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-transparent hover:bg-[#C96442]/20 active:bg-[#C96442]/35 transition-colors no-print group"
              >
                <div className="h-8 w-0.5 rounded-full bg-[#DDD8CC] group-hover:bg-[#C96442]" />
              </div>
            </>
          )}

          {/* Center Stage: Overview or Focused Day Timeline Studio */}
          <main className="min-w-0 flex-1 overflow-y-auto px-3 py-5 sm:px-5 lg:px-6 pb-24 lg:pb-8">
            <div className="mx-auto max-w-3xl">
              {activeDay ? (
                <DayTimeline
                  trip={trip}
                  day={activeDay}
                  readOnly={readOnly}
                  onUpdateDayTitle={handleUpdateDayTitle}
                  onAutoCascadeTimes={handleAutoCascadeTimes}
                  onUpdateItem={handleUpdateItem}
                  onRemoveFromDay={handleRemoveFromDay}
                  onMoveToDay={handleMoveToDay}
                  onEditBlock={(b) => setEditingBlock(b)}
                  onUpdateTransit={handleUpdateTransit}
                  onReestimateTransit={handleReestimateTransit}
                  dropIndicatorIndex={dropIndicatorIndex}
                  isDraggingFromVault={Boolean(activeVaultBlock)}
                  canUndo={pastCount > 0}
                  canRedo={futureCount > 0}
                  onUndo={() => void undo()}
                  onRedo={() => void redo()}
                  onHoverBlock={setHoveredBlockId}
                  onFocusBlockOnMap={(blockId) => {
                    setSelectedBlockId(blockId);
                    setRightDrawerTab("map");
                    setMobileSheetTab("map");
                  }}
                  onOpenIngest={() => setIngestOpen(true)}
                  photosByBlockId={photosByBlockId}
                  onSplitBlockCost={handleOpenSplitForBlock}
                  onSplitTransitCost={handleOpenSplitForTransit}
                  onOpenPhotoGallery={() => setWorkspaceTab("photos")}
                  onQuickUploadPhoto={(b) => setUploadPhotoBlock(b)}
                />
              ) : (
                <div className="space-y-4">
                  <TripHierarchy
                    trip={trip}
                    selectedDayId={activeDayId}
                    onSelectDay={(id) => setActiveDayId(id)}
                    readOnly={readOnly}
                  />
                  {!readOnly && (
                    <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[#DDD8CC] bg-[#F7F5EF] p-4">
                      <Button
                        type="button"
                        size="sm"
                        onClick={openAddCity}
                        iconLeft={<Plus className="h-3.5 w-3.5" strokeWidth={1.5} />}
                      >
                        Add City / Destination
                      </Button>
                      {trip.destinations.length > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleAddDay(trip.destinations[0].id)}
                          iconLeft={<Plus className="h-3.5 w-3.5" strokeWidth={1.5} />}
                        >
                          Add Day to {trip.destinations[0].name}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </main>

          {/* Right Panel: Resizable Split (Vault + Map) or Single Tab */}
          {!rightPanelCollapsed && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize Place Vault and Map panel"
                onPointerDown={(e) => startPanelResize(e, "right")}
                className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-transparent hover:bg-[#C96442]/20 active:bg-[#C96442]/35 transition-colors no-print group"
              >
                <div className="h-8 w-0.5 rounded-full bg-[#DDD8CC] group-hover:bg-[#C96442]" />
              </div>
              <aside
                style={{ width: `${rightPanelWidth}px` }}
                className="hidden lg:flex shrink-0 flex-col border-l border-[#E8E4DA] bg-[#F7F5EF] no-print"
              >
                {/* Mode switcher: Place Vault | Live Map | Split (Both) */}
                <div className="flex border-b border-[#E8E4DA] bg-[#FAF9F5] p-1.5 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRightSplitMode(false);
                      setRightDrawerTab("vault");
                      try {
                        window.localStorage.setItem("koto-right-split-mode", "false");
                      } catch {}
                    }}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                      !rightSplitMode && rightDrawerTab === "vault"
                        ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs border border-[#E8E4DA]"
                        : "text-[#5C5952] hover:bg-[#EFECE3]"
                    }`}
                  >
                    <Package className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
                    Place Vault ({trip.place_blocks.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRightSplitMode(false);
                      setRightDrawerTab("map");
                      try {
                        window.localStorage.setItem("koto-right-split-mode", "false");
                      } catch {}
                    }}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                      !rightSplitMode && rightDrawerTab === "map"
                        ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs border border-[#E8E4DA]"
                        : "text-[#5C5952] hover:bg-[#EFECE3]"
                    }`}
                  >
                    <MapIcon className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
                    Live Map
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRightSplitMode(true);
                      if (rightPanelWidth < 540) {
                        setRightPanelWidth(620);
                        try {
                          window.localStorage.setItem("koto-right-panel-w", "620");
                        } catch {}
                      }
                      try {
                        window.localStorage.setItem("koto-right-split-mode", "true");
                      } catch {}
                    }}
                    className={`flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      rightSplitMode
                        ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs border border-[#E8E4DA]"
                        : "text-[#5C5952] hover:bg-[#EFECE3]"
                    }`}
                    title="Keep Place Vault and Live Map open side-by-side"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
                    Both
                  </button>
                </div>

                {/* Split view or single tab */}
                <div className="flex min-h-0 flex-1">
                  {(rightSplitMode || rightDrawerTab === "vault") && (
                    <div
                      style={
                        rightSplitMode
                          ? { width: `${Math.round(vaultSplitRatio * 100)}%` }
                          : undefined
                      }
                      className={`min-h-0 flex flex-col ${
                        rightSplitMode ? "shrink-0" : "flex-1"
                      }`}
                    >
                      <PlaceVaultDrawer
                        tripId={trip.id}
                        destinations={trip.destinations}
                        blocks={trip.place_blocks}
                        scheduledBlockIds={scheduledBlockIds}
                        activeDestinationId={activeDestination?.id ?? null}
                        readOnly={readOnly}
                        onAddToActiveDay={
                          activeDay
                            ? (block) =>
                                void insertVaultBlockAt(
                                  block,
                                  activeDay.id,
                                  activeDay.items.length
                                )
                            : undefined
                        }
                        onEditBlock={(b) => setEditingBlock(b)}
                        onDeleteBlock={(id) => void handleDeleteBlock(id)}
                        onOpenIngest={() => setIngestOpen(true)}
                      />
                    </div>
                  )}

                  {rightSplitMode && (
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      aria-label="Resize Place Vault and Live Map split"
                      onPointerDown={(e) =>
                        startPanelResize(
                          e,
                          "split",
                          e.currentTarget.parentElement
                        )
                      }
                      className="flex w-1.5 shrink-0 cursor-col-resize items-center justify-center border-l border-[#E8E4DA] bg-transparent hover:bg-[#C96442]/20 active:bg-[#C96442]/35 transition-colors group"
                    >
                      <div className="h-8 w-0.5 rounded-full bg-[#DDD8CC] group-hover:bg-[#C96442]" />
                    </div>
                  )}

                  {(rightSplitMode || rightDrawerTab === "map") && (
                    <div className="min-h-0 flex flex-1 p-3">
                      <DynamicItineraryMap
                        dayItems={activeDay?.items ?? []}
                        transitSegments={activeDay?.transit_segments ?? []}
                        vaultBlocks={trip.place_blocks}
                        hoveredBlockId={hoveredBlockId}
                        selectedBlockId={selectedBlockId}
                        onSelectBlock={setSelectedBlockId}
                        onHoverBlock={setHoveredBlockId}
                      />
                    </div>
                  )}
                </div>
              </aside>
            </>
          )}
        </div>

        {/* Mobile Bottom Bar (< 1024px) */}
        <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#DDD8CC] bg-[#FFFFFF]/95 p-1 shadow-lg backdrop-blur-md lg:hidden no-print">
          <button
            type="button"
            onClick={() => {
              setMobileSheetTab("tree");
              setMobileSheetOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
          >
            <Layers className="h-3.5 w-3.5 text-[#C96442]" />
            Days
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileSheetTab("vault");
              setMobileSheetOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
          >
            <Package className="h-3.5 w-3.5 text-[#C96442]" />
            Vault
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileSheetTab("map");
              setMobileSheetOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
          >
            <MapIcon className="h-3.5 w-3.5 text-[#C96442]" />
            Map
          </button>
        </div>

        {/* Mobile Slide-up Sheet (< 1024px) */}
        {mobileSheetOpen && (
          <div
            className="fixed inset-0 z-40 flex items-end bg-[#1F1E1C]/35 lg:hidden"
            onClick={() => setMobileSheetOpen(false)}
          >
            <div
              className="flex h-[78vh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[#DDD8CC] bg-[#FAF9F5] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#E8E4DA] px-4 py-2.5">
                <div className="flex gap-1">
                  {(["tree", "vault", "map"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMobileSheetTab(tab)}
                      className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                        mobileSheetTab === tab
                          ? "bg-[#C96442] text-[#FFFFFF]"
                          : "text-[#5C5952] hover:bg-[#EFECE3]"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close sheet"
                  className="rounded-full p-1 text-[#5C5952] hover:bg-[#EFECE3]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto">
                {mobileSheetTab === "tree" && (
                  <div className="p-4 space-y-3">
                    <TripHierarchy
                      trip={trip}
                      selectedDayId={activeDayId}
                      onSelectDay={(id) => {
                        setActiveDayId(id);
                        setMobileSheetOpen(false);
                      }}
                      readOnly={readOnly}
                    />
                  </div>
                )}
                {mobileSheetTab === "vault" && (
                  <PlaceVaultDrawer
                    tripId={trip.id}
                    destinations={trip.destinations}
                    blocks={trip.place_blocks}
                    scheduledBlockIds={scheduledBlockIds}
                    activeDestinationId={activeDestination?.id ?? null}
                    readOnly={readOnly}
                    onAddToActiveDay={
                      activeDay
                        ? (block) => {
                            void insertVaultBlockAt(
                              block,
                              activeDay.id,
                              activeDay.items.length
                            );
                            setMobileSheetOpen(false);
                          }
                        : undefined
                    }
                    onEditBlock={(b) => setEditingBlock(b)}
                    onDeleteBlock={(id) => void handleDeleteBlock(id)}
                    onOpenIngest={() => {
                      setMobileSheetOpen(false);
                      setIngestOpen(true);
                    }}
                  />
                )}
                {mobileSheetTab === "map" && (
                  <div className="h-full p-3">
                    <DynamicItineraryMap
                      dayItems={activeDay?.items ?? []}
                      transitSegments={activeDay?.transit_segments ?? []}
                      vaultBlocks={trip.place_blocks}
                      hoveredBlockId={hoveredBlockId}
                      selectedBlockId={selectedBlockId}
                      onSelectBlock={setSelectedBlockId}
                      onHoverBlock={setHoveredBlockId}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </>
        )}
      </div>

      <DragOverlay dropAnimation={null}>
        <DayTimelineDragOverlay
          activeVaultBlock={activeVaultBlock}
          activeTimelineItem={activeTimelineItem}
        />
      </DragOverlay>

      {/* Modals */}
      {!readOnly && (
        <QuickIngestBar
          tripId={trip.id}
          destinations={trip.destinations}
          defaultDestinationId={activeDestination?.id ?? null}
          open={ingestOpen}
          onOpenChange={setIngestOpen}
          onSaveDrafts={handleSaveDrafts}
          onSelectGeocode={handleSelectGeocode}
        />
      )}

      <BlockEditorModal
        block={editingBlock}
        destinations={trip.destinations}
        open={Boolean(editingBlock)}
        onOpenChange={(open) => {
          if (!open) setEditingBlock(null);
        }}
        onSave={handleSaveEditedBlock}
        tripId={trip.id}
        photos={editingBlock ? (photosByBlockId[editingBlock.id] ?? []) : []}
        onOpenPhotoGallery={() => setWorkspaceTab("photos")}
        onPhotosUploaded={(uploaded) => {
          setPhotos((prev) => [...uploaded, ...prev]);
          router.refresh();
        }}
      />

      {!readOnly && (
        <ExpenseSplitModal
          tripId={trip.id}
          baseCurrency={trip.default_currency}
          members={members}
          open={splitModalOpen}
          onOpenChange={setSplitModalOpen}
          initialValues={splitInitialValues}
          onSaved={() => {
            void queryClient.invalidateQueries({
              queryKey: ["trip-expenses", trip.id],
            });
          }}
        />
      )}

      <Dialog
        open={Boolean(uploadPhotoBlock)}
        onOpenChange={(open) => {
          if (!open) setUploadPhotoBlock(null);
        }}
        title={
          uploadPhotoBlock
            ? `Upload photos · ${uploadPhotoBlock.title}`
            : "Upload photos"
        }
        description="Photos are stored directly in your personal Google Drive Koto Trips folder."
      >
        {uploadPhotoBlock && (
          <PlacePhotoUploader
            tripId={trip.id}
            destinationId={uploadPhotoBlock.destination_id}
            dayId={activeDayId}
            placeBlockId={uploadPhotoBlock.id}
            onUploaded={(uploaded) => {
              setPhotos((prev) => [...uploaded, ...prev]);
              setUploadPhotoBlock(null);
              router.refresh();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={cloudModalOpen}
        onOpenChange={setCloudModalOpen}
        title="Cloud & Storage"
        description="Connect your personal Google Drive to store trip photos at $0 cost."
      >
        <CloudConnectCard
          status={cloudStatus}
          onStatusChanged={() => {
            void queryClient.invalidateQueries({
              queryKey: ["cloud-google-status"],
            });
          }}
        />
      </Dialog>

      {isOwner && (
        <ShareTripModal
          tripId={trip.id}
          tripTitle={trip.title}
          open={shareOpen}
          onOpenChange={setShareOpen}
          isOwner={isOwner}
        />
      )}

      {/* Edit Trip Details Modal */}
      {!readOnly && (
        <Dialog
          open={tripEditOpen}
          onOpenChange={setTripEditOpen}
          title="Edit trip details"
          description="Update your trip title, subtitle, country, dates, or default currency."
        >
          <form onSubmit={handleSaveTripDetails} className="space-y-4">
            <Input
              label="Trip title"
              required
              value={tripTitleDraft}
              onChange={(e) => setTripTitleDraft(e.target.value)}
            />
            <Input
              label="Subtitle (optional)"
              value={tripSubtitleDraft}
              onChange={(e) => setTripSubtitleDraft(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Emoji"
                value={tripEmojiDraft}
                onChange={(e) => setTripEmojiDraft(e.target.value)}
                maxLength={4}
              />
              <Input
                label="Country code"
                value={tripCountryDraft}
                onChange={(e) => setTripCountryDraft(e.target.value)}
                maxLength={4}
              />
              <Select
                label="Currency"
                value={tripCurrencyDraft}
                onChange={(e) => setTripCurrencyDraft(e.target.value)}
              >
                {WORLD_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Start date"
                type="date"
                value={tripStartDraft}
                onChange={(e) => setTripStartDraft(e.target.value)}
              />
              <Input
                label="End date"
                type="date"
                value={tripEndDraft}
                onChange={(e) => setTripEndDraft(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setTripEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={tripSaving}>
                Save Changes
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {/* Add / Edit City Modal */}
      {!readOnly && (
        <Dialog
          open={cityModalOpen}
          onOpenChange={setCityModalOpen}
          title={editingCityId ? "Edit city / destination" : "Add city / destination"}
          description="Organize your trip into cities or regions, then add days inside each."
        >
          <form onSubmit={handleSaveCity} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="City / Destination name"
                required
                placeholder="e.g. Ujjain, Tokyo, Paris"
                value={cityNameDraft}
                onChange={(e) => setCityNameDraft(e.target.value)}
              />
              <Input
                label="Region / State (optional)"
                placeholder="e.g. Madhya Pradesh, Kanto"
                value={cityRegionDraft}
                onChange={(e) => setCityRegionDraft(e.target.value)}
              />
            </div>
            <Input
              label="Arrival transit summary (optional)"
              placeholder="e.g. Train from Indore · 1h 15m"
              value={cityTransitDraft}
              onChange={(e) => setCityTransitDraft(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Start date"
                type="date"
                value={cityStartDraft}
                onChange={(e) => setCityStartDraft(e.target.value)}
              />
              <Input
                label="End date"
                type="date"
                value={cityEndDraft}
                onChange={(e) => setCityEndDraft(e.target.value)}
              />
            </div>
            <Textarea
              label="Notes (optional)"
              rows={2}
              placeholder="Base neighborhood, check-in notes..."
              value={cityNotesDraft}
              onChange={(e) => setCityNotesDraft(e.target.value)}
            />
            <div className="flex items-center justify-between gap-2 pt-2">
              {editingCityId ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void handleDeleteCity(editingCityId)}
                  className="text-[#A63A26] hover:bg-[#FDF0ED] hover:text-[#A63A26]"
                  iconLeft={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Delete City
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCityModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={citySaving}>
                  {editingCityId ? "Save City" : "Add City"}
                </Button>
              </div>
            </div>
          </form>
        </Dialog>
      )}
    </DndContext>
  );
}
