import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service — Koto",
  description: "Terms of Service for Koto Travel Itinerary Studio.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#FAF9F5] px-4 py-12 text-[#1F1E1C]">
      <div className="mx-auto max-w-2xl space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5952] hover:text-[#1F1E1C] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Back to Koto</span>
        </Link>

        <header className="space-y-2 border-b border-[#E8E4DA] pb-6">
          <h1 className="font-editorial text-3xl font-medium tracking-tight text-[#1F1E1C]">
            Terms of Service
          </h1>
          <p className="text-sm text-[#5C5952]">
            Last updated: December 2026
          </p>
        </header>

        <section className="space-y-4 text-sm leading-relaxed text-[#5C5952]">
          <p>
            Koto is provided as a personal and collaborative travel itinerary planning studio. You retain full ownership of all itineraries, expense records, and photos stored in your personal Google Drive.
          </p>
          <p>
            Transit durations, exchange rates, and map routes are estimates for planning convenience—always verify schedules and fares locally when traveling.
          </p>
        </section>
      </div>
    </main>
  );
}
