import type { Metadata } from "next";
import type { TripRow } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "./DashboardClient";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let trips: TripRow[] = [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("trips")
      .select("*")
      .eq("is_archived", false)
      .order("updated_at", { ascending: false });

    if (data) {
      trips = data as TripRow[];
    }
  } catch {
    trips = [];
  }

  return <DashboardClient initialTrips={trips} />;
}
