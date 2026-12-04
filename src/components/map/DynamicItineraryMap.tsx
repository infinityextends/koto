"use client";

import dynamic from "next/dynamic";
import type { ItineraryMapProps } from "@/types/contracts";

export const DynamicItineraryMap = dynamic<ItineraryMapProps>(
  () => import("./ItineraryMap").then((mod) => mod.ItineraryMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[280px] w-full flex-col items-center justify-center rounded-2xl border border-[#E8E4DA] bg-[#F7F5EF] p-6 text-center">
        <div className="h-8 w-8 animate-pulse rounded-full bg-[#EFECE3]" />
        <p className="mt-2.5 text-xs font-medium text-[#8C887E]">
          Loading interactive map…
        </p>
      </div>
    ),
  }
);
