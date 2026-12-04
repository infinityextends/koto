import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTripTree } from "@/lib/repositories/tripRepository";
import { TripWorkspaceClient } from "./TripWorkspaceClient";

export const metadata: Metadata = {
  title: "Trip Workspace",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function TripPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const trip = await getTripTree(supabase, tripId, user.id);
  if (!trip) {
    notFound();
  }

  return <TripWorkspaceClient initialTrip={trip} />;
}
