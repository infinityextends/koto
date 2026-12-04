"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, Plus, Sparkles } from "lucide-react";
import type { TripRow } from "@/types/database";
import { TripCard } from "@/components/hierarchy/TripCard";
import {
  Button,
  Dialog,
  EmptyState,
  Input,
  Select,
  toast,
} from "@/components/ui";

export function DashboardClient({
  initialTrips,
}: {
  initialTrips: TripRow[];
}) {
  const router = useRouter();
  const [trips, setTrips] = useState<TripRow[]>(initialTrips);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [coverEmoji, setCoverEmoji] = useState("✦");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("JPY");

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/trips/seed-demo", {
        method: "POST",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to seed Demo Japan Trip");
      }
      const data = (await res.json()) as { tripId?: string; trip?: TripRow };
      const createdId = data.tripId ?? data.trip?.id;
      toast({
        title: "Demo Japan Trip ready",
        description: "Tokyo, Kyoto & Osaka itinerary seeded.",
        variant: "success",
      });
      if (createdId) {
        router.push(`/trip/${createdId}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      toast({
        title: "Could not create Demo Japan Trip",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          country_code: countryCode.trim().toUpperCase() || null,
          cover_emoji: coverEmoji.trim() || "✦",
          cover_color: "#EFECE6",
          start_date: startDate || null,
          end_date: endDate || null,
          default_currency: defaultCurrency || "USD",
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to create trip");
      }
      const data = (await res.json()) as { trip: TripRow };
      setTrips((prev) => [data.trip, ...prev]);
      setCreateOpen(false);
      setTitle("");
      setSubtitle("");
      setCountryCode("");
      setStartDate("");
      setEndDate("");
      toast({ title: "Trip created", variant: "success" });
      router.push(`/trip/${data.trip.id}`);
    } catch (err) {
      toast({
        title: "Could not create trip",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete trip");
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      toast({ title: "Trip deleted", variant: "success" });
    } catch {
      toast({ title: "Could not delete trip", variant: "error" });
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E8E4DA] pb-6">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-[#1F1E1C] leading-tight">
            Your Trips
          </h1>
          <p className="mt-1 text-sm text-[#5C5952]">
            Organize inspiration into modular, chronological journeys.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            loading={seeding}
            onClick={handleSeedDemo}
            iconLeft={<Sparkles className="h-4 w-4 text-[#C96442]" strokeWidth={1.5} />}
          >
            Explore with Demo Japan Trip
          </Button>
          <Button
            onClick={() => setCreateOpen(true)}
            iconLeft={<Plus className="h-4 w-4" strokeWidth={1.5} />}
          >
            New Trip
          </Button>
        </div>
      </div>

      <div className="mt-8">
        {trips.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-5 w-5" strokeWidth={1.5} />}
            title="No trips in your workspace yet"
            description="Start a blank journey or explore Koto immediately with our curated Tokyo, Kyoto & Osaka itinerary."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  loading={seeding}
                  onClick={handleSeedDemo}
                  iconLeft={<Sparkles className="h-4 w-4" strokeWidth={1.5} />}
                >
                  Explore with Demo Japan Trip
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setCreateOpen(true)}
                  iconLeft={<Plus className="h-4 w-4" strokeWidth={1.5} />}
                >
                  New Trip
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onOpen={(id) => router.push(`/trip/${id}`)}
                onDelete={handleDeleteTrip}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create a new trip"
        description="Set the country or journey frame. You can add cities, days, and blocks next."
      >
        <form onSubmit={handleCreateTrip} className="space-y-4">
          <Input
            label="Trip title"
            required
            placeholder="e.g. Autumn in Japan"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <Input
            label="Subtitle (optional)"
            placeholder="e.g. Architecture, ramen & cedar forests"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Emoji"
              value={coverEmoji}
              onChange={(e) => setCoverEmoji(e.target.value)}
              maxLength={4}
            />
            <Input
              label="Country code"
              placeholder="JP"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              maxLength={4}
            />
            <Select
              label="Currency"
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value)}
            >
              <option value="JPY">JPY</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="KRW">KRW</option>
              <option value="SGD">SGD</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Trip
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
