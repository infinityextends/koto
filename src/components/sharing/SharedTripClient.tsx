"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  MapPin,
  Navigation,
  Receipt,
} from "lucide-react";
import type {
  DayWithTimeline,
  DestinationWithDays,
  ExpenseSplit,
  PlaceBlock,
  SharedTripSnapshot,
  TripExpenseWithSplits,
  TripWithTree,
} from "@/types/domain";
import { createClient } from "@/lib/supabase/client";
import { TripHierarchy, BreadcrumbNav } from "@/components/hierarchy";
import { TripMembersBar, TripSplitsView } from "@/components/splits";
import { PlacePhotoStrip } from "@/components/photos/PlacePhotoStrip";
import { TripPhotoGallery } from "@/components/photos/TripPhotoGallery";
import { Badge, Card, toast } from "@/components/ui";
import { SharedTripBanner } from "./SharedTripBanner";

function buildTripTree(snapshot: SharedTripSnapshot): TripWithTree {
  const blockMap = new Map<string, PlaceBlock>();
  for (const block of snapshot.place_blocks) {
    blockMap.set(block.id, block);
  }

  const daysByDest = new Map<string, DayWithTimeline[]>();
  for (const day of snapshot.days) {
    const items = snapshot.timeline_items
      .filter((item) => item.day_id === day.id)
      .sort((a, b) => a.sort_key.localeCompare(b.sort_key))
      .map((item) => ({
        ...item,
        block: blockMap.get(item.block_id) ?? {
          id: item.block_id,
          trip_id: snapshot.trip.id,
          destination_id: day.destination_id,
          title: "Place",
          category: "other",
          address: null,
          lat: null,
          lng: null,
          google_maps_url: null,
          cover_image_url: null,
          estimated_duration_min: item.duration_min,
          cost_amount: null,
          cost_currency: snapshot.trip.default_currency,
          opening_hours: null,
          booking_status: "none",
          booking_url: null,
          booking_ref: null,
          source_links: [],
          tags: [],
          notes: null,
          created_by: null,
          created_at: item.created_at,
          updated_at: item.created_at,
        },
      }));

    const transit_segments = snapshot.transit_segments.filter(
      (seg) => seg.day_id === day.id
    );

    const dayWithTimeline: DayWithTimeline = {
      ...day,
      items,
      transit_segments,
    };

    const existing = daysByDest.get(day.destination_id) ?? [];
    existing.push(dayWithTimeline);
    daysByDest.set(day.destination_id, existing);
  }

  const destinations: DestinationWithDays[] = snapshot.destinations
    .slice()
    .sort((a, b) => a.sort_key.localeCompare(b.sort_key))
    .map((dest) => ({
      ...dest,
      days: (daysByDest.get(dest.id) ?? []).sort((a, b) =>
        a.sort_key.localeCompare(b.sort_key)
      ),
    }));

  return {
    ...snapshot.trip,
    destinations,
    place_blocks: snapshot.place_blocks,
  };
}

export function SharedTripClient({
  snapshot,
  token,
}: {
  snapshot: SharedTripSnapshot;
  token: string;
}) {
  const router = useRouter();
  const trip = useMemo(() => buildTripTree(snapshot), [snapshot]);

  const firstDayId =
    trip.destinations[0]?.days[0]?.id ?? null;
  const [selectedDayId, setSelectedDayId] = useState<string | null>(firstDayId);
  const [activeTab, setActiveTab] = useState<"itinerary" | "splits" | "photos">(
    "itinerary"
  );
  const [isClaiming, setIsClaiming] = useState(false);

  const sharedMembers = useMemo(
    () => snapshot.members ?? [],
    [snapshot.members]
  );

  const sharedExpenses = useMemo<TripExpenseWithSplits[]>(() => {
    const rawExpenses = snapshot.expenses ?? [];
    const rawSplits = snapshot.expense_splits ?? [];
    const memberMap = new Map(sharedMembers.map((m) => [m.id, m]));
    const splitsByExpense = new Map<string, ExpenseSplit[]>();
    for (const s of rawSplits) {
      const list = splitsByExpense.get(s.expense_id) ?? [];
      list.push(s);
      splitsByExpense.set(s.expense_id, list);
    }
    return rawExpenses.map((exp) => ({
      ...exp,
      splits: splitsByExpense.get(exp.id) ?? [],
      paid_by: memberMap.get(exp.paid_by_member_id) ?? null,
    }));
  }, [snapshot.expenses, snapshot.expense_splits, sharedMembers]);

  const sharedPhotos = useMemo(
    () => snapshot.photos ?? [],
    [snapshot.photos]
  );

  const photosByBlockId = useMemo(() => {
    const map: Record<string, typeof sharedPhotos> = {};
    for (const p of sharedPhotos) {
      if (!p.place_block_id) continue;
      if (!map[p.place_block_id]) map[p.place_block_id] = [];
      map[p.place_block_id].push(p);
    }
    return map;
  }, [sharedPhotos]);

  let selectedContext: {
    destination: (typeof trip.destinations)[number];
    day: (typeof trip.destinations)[number]["days"][number];
  } | null = null;
  for (const dest of trip.destinations) {
    const found = dest.days.find((day) => day.id === selectedDayId);
    if (found) {
      selectedContext = { destination: dest, day: found };
      break;
    }
  }

  const handleClaimEdit = async () => {
    setIsClaiming(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push(`/login?next=${encodeURIComponent(`/share/${token}`)}`);
        return;
      }

      const { data: claimedTripId, error } = await supabase.rpc(
        "claim_share_link",
        { p_raw_token: token }
      );

      if (error || !claimedTripId) {
        throw new Error(error?.message ?? "Share link could not be claimed");
      }

      toast({
        title: "Editor access granted",
        description: "Opening your collaborative trip workspace.",
        variant: "success",
      });
      router.push(`/trip/${claimedTripId}`);
    } catch (err) {
      toast({
        title: "Could not claim edit access",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setIsClaiming(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1F1E1C]">
      <header className="border-b border-[#E8E4DA] bg-[#FAF9F5]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-editorial text-lg font-medium text-[#1F1E1C] hover:text-[#C96442] transition-colors"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#C96442] text-xs font-sans font-semibold text-[#FFFFFF]">
              K
            </span>
            <span>Koto</span>
          </Link>

          <Link
            href="/login"
            className="text-xs font-medium text-[#5C5952] hover:text-[#1F1E1C] transition-colors"
          >
            Sign in
          </Link>
        </div>
      </header>

      <SharedTripBanner
        permission={snapshot.permission}
        label={snapshot.label}
        expiresAt={snapshot.expires_at}
        onClaimEdit={
          snapshot.permission === "edit" ? handleClaimEdit : undefined
        }
        isClaiming={isClaiming}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <BreadcrumbNav
            tripTitle={trip.title}
            destinationName={selectedContext?.destination.name}
            dayTitle={
              selectedContext
                ? `Day ${selectedContext.day.day_number} · ${selectedContext.day.title}`
                : null
            }
            onNavigateTrip={() => setSelectedDayId(null)}
          />

          {sharedMembers.length > 0 && (
            <TripMembersBar
              tripId={trip.id}
              members={sharedMembers}
              readOnly
            />
          )}
        </div>

        {/* Read-only Workspace View Switcher */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Shared trip sections"
            className="inline-flex items-center gap-1 rounded-full border border-[#E8E4DA] bg-[#F7F5EF] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "itinerary"}
              onClick={() => setActiveTab("itinerary")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === "itinerary"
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
              aria-selected={activeTab === "splits"}
              onClick={() => setActiveTab("splits")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === "splits"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              <Receipt className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
              <span>Expenses &amp; Splits</span>
              <span className="rounded-full bg-[#F9EAE4] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#B55434]">
                {sharedMembers.filter((m) => m.is_active).length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "photos"}
              onClick={() => setActiveTab("photos")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === "photos"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
              <span>Photos</span>
              <span className="rounded-full bg-[#EFECE3] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#5C5952]">
                {sharedPhotos.length}
              </span>
            </button>
          </div>
        </div>

        {activeTab === "splits" ? (
          <TripSplitsView
            tripId={trip.id}
            baseCurrency={trip.default_currency}
            members={sharedMembers}
            expenses={sharedExpenses}
            readOnly
          />
        ) : activeTab === "photos" ? (
          <TripPhotoGallery
            tripId={trip.id}
            destinations={trip.destinations}
            placeBlocks={trip.place_blocks}
            photos={sharedPhotos}
            readOnly
            shareToken={token}
            onJumpToBlock={(_blockId, dayId) => {
              if (dayId) setSelectedDayId(dayId);
              setActiveTab("itinerary");
            }}
          />
        ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <TripHierarchy
              trip={trip}
              selectedDayId={selectedDayId}
              onSelectDay={(id) => setSelectedDayId(id)}
              readOnly
            />
          </div>

          <div className="lg:col-span-7">
            {selectedContext ? (
              <Card className="p-5 sm:p-6">
                <div className="border-b border-[#E8E4DA] pb-4">
                  <div className="flex items-center gap-2">
                    <Badge variant="accent" className="font-tabular">
                      Day {selectedContext.day.day_number}
                    </Badge>
                    <span className="text-xs text-[#8C887E]">
                      {selectedContext.destination.name}
                    </span>
                  </div>
                  <h2 className="mt-2 font-editorial text-2xl font-medium text-[#1F1E1C]">
                    {selectedContext.day.title}
                  </h2>
                  {selectedContext.day.summary_notes ? (
                    <p className="mt-1.5 text-sm text-[#5C5952] leading-relaxed">
                      {selectedContext.day.summary_notes}
                    </p>
                  ) : null}
                </div>

                <div className="mt-5 space-y-3">
                  {selectedContext.day.items.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#8C887E]">
                      No stops scheduled for this day yet.
                    </p>
                  ) : (
                    selectedContext.day.items.map((item, idx) => {
                      const nextItem = selectedContext.day.items[idx + 1];
                      const segment = nextItem
                        ? selectedContext.day.transit_segments.find(
                            (s) =>
                              s.from_item_id === item.id &&
                              s.to_item_id === nextItem.id
                          )
                        : undefined;

                      return (
                        <div key={item.id} className="space-y-2.5">
                          <div className="flex gap-3 rounded-[14px] border border-[#E8E4DA] bg-[#FFFFFF] p-4">
                            <div className="w-16 shrink-0 pt-0.5">
                              <span className="font-tabular text-xs font-medium text-[#5C5952]">
                                {item.start_time ?? `#${idx + 1}`}
                              </span>
                              <div className="mt-1 font-tabular text-[11px] text-[#8C887E]">
                                {item.duration_min}m
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-semibold text-[#1F1E1C]">
                                  {item.block.title}
                                </h3>
                                <Badge category={item.block.category}>
                                  {item.block.category}
                                </Badge>
                              </div>

                              {item.block.address ? (
                                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#5C5952]">
                                  <MapPin
                                    className="h-3.5 w-3.5 shrink-0 text-[#8C887E]"
                                    strokeWidth={1.5}
                                  />
                                  <span className="truncate">
                                    {item.block.address}
                                  </span>
                                </p>
                              ) : null}

                              {item.slot_notes || item.block.notes ? (
                                <p className="mt-2 text-xs text-[#5C5952] leading-relaxed">
                                  {item.slot_notes ?? item.block.notes}
                                </p>
                              ) : null}

                              {(photosByBlockId[item.block.id]?.length ?? 0) > 0 && (
                                <div className="mt-2.5">
                                  <PlacePhotoStrip
                                    photos={photosByBlockId[item.block.id]}
                                    readOnly
                                    shareToken={token}
                                    onOpenGallery={() => setActiveTab("photos")}
                                  />
                                </div>
                              )}

                              {item.block.google_maps_url ? (
                                <a
                                  href={item.block.google_maps_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#C96442] hover:underline"
                                >
                                  <span>Open in Maps</span>
                                  <ExternalLink
                                    className="h-3 w-3"
                                    strokeWidth={1.5}
                                  />
                                </a>
                              ) : null}
                            </div>
                          </div>

                          {segment ? (
                            <div className="flex items-center justify-center py-0.5">
                              <div className="inline-flex items-center gap-2 rounded-full border border-[#CFE0E6] bg-[#EDF3F5] px-3 py-1 text-[11px] font-medium text-[#3B6073]">
                                <Navigation
                                  className="h-3 w-3"
                                  strokeWidth={1.5}
                                />
                                <span className="capitalize">
                                  {segment.line_name || segment.mode}
                                </span>
                                {segment.duration_min ? (
                                  <span className="font-tabular inline-flex items-center gap-1">
                                    <Clock
                                      className="h-3 w-3"
                                      strokeWidth={1.5}
                                    />
                                    {segment.duration_min}m
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            ) : (
              <Card subtle className="p-8 text-center">
                <p className="font-editorial text-lg text-[#1F1E1C]">
                  Select a day from the hierarchy
                </p>
                <p className="mt-1 text-sm text-[#5C5952]">
                  Choose any day on the left to inspect its chronological stops and transit routes.
                </p>
                <div className="mt-4">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C96442] hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Back to Koto</span>
                  </Link>
                </div>
              </Card>
            )}
          </div>
        </div>
        )}
      </main>
    </div>
  );
}
