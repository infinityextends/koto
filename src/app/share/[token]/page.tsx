import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import type { SharedTripSnapshot } from "@/types/domain";
import { createClient } from "@/lib/supabase/server";
import { SharedTripClient } from "@/components/sharing/SharedTripClient";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Shared Itinerary",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function ShareTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let snapshot: SharedTripSnapshot | null = null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_shared_trip_snapshot", {
      p_raw_token: token,
    });
    if (!error && data) {
      snapshot = data as SharedTripSnapshot;
    }
  } catch {
    snapshot = null;
  }

  if (!snapshot || !snapshot.trip) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F5] px-4 py-12 text-[#1F1E1C]">
        <Card className="w-full max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#EBC6BE] bg-[#FDF0ED] text-[#A63A26]">
            <ShieldAlert className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <h1 className="font-editorial text-2xl font-medium text-[#1F1E1C]">
            This share link is unavailable
          </h1>
          <p className="mt-2 text-sm text-[#5C5952] leading-relaxed">
            The link may have expired, been revoked by the trip owner, or does not exist.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex h-9 items-center justify-center rounded-[12px] bg-[#C96442] px-4 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434]"
            >
              Return to Koto
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <SharedTripClient snapshot={snapshot} token={token} />;
}
