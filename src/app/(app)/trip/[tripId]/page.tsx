import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCloudConnectionSummary } from "@/lib/repositories/cloudRepository";
import { listTripExpenses } from "@/lib/repositories/expenseRepository";
import { listTripMembers } from "@/lib/repositories/memberRepository";
import { listTripPhotos } from "@/lib/repositories/photoRepository";
import { getTripTree } from "@/lib/repositories/tripRepository";
import type {
  CloudConnectionSummary,
  TripExpenseWithSplits,
  TripMember,
  TripPhoto,
} from "@/types/domain";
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

  const [initialMembers, initialExpenses, initialPhotos, initialCloudStatus] =
    await Promise.all([
      listTripMembers(supabase, tripId).catch((): TripMember[] => []),
      listTripExpenses(supabase, tripId).catch(
        (): TripExpenseWithSplits[] => []
      ),
      listTripPhotos(supabase, tripId).catch((): TripPhoto[] => []),
      getCloudConnectionSummary(supabase, user.id).catch(
        (): CloudConnectionSummary | null => null
      ),
    ]);

  return (
    <TripWorkspaceClient
      initialTrip={trip}
      initialMembers={initialMembers}
      initialExpenses={initialExpenses}
      initialPhotos={initialPhotos}
      initialCloudStatus={initialCloudStatus}
    />
  );
}
