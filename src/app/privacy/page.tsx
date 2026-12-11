import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — Koto",
  description: "How Koto protects your travel itineraries, splits, and Google Drive photos.",
};

export default function PrivacyPage() {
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

        <header className="space-y-3 border-b border-[#E8E4DA] pb-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E4DA] bg-[#F7F5EF] px-3 py-1 text-xs font-medium text-[#38664D]">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Private by Default</span>
          </div>
          <h1 className="font-editorial text-3xl font-medium tracking-tight text-[#1F1E1C]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[#5C5952]">
            Last updated: December 2026
          </p>
        </header>

        <section className="space-y-5 text-sm leading-relaxed text-[#5C5952]">
          <div className="rounded-2xl border border-[#E8E4DA] bg-[#FFFFFF] p-5 space-y-2">
            <h2 className="font-editorial text-lg font-medium text-[#1F1E1C] flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#C96442]" strokeWidth={1.5} />
              1. Your Itineraries &amp; Expenses Stay Yours
            </h2>
            <p>
              Koto stores your trips, destinations, days, place blocks, members, and expense splits in a PostgreSQL database protected by Row-Level Security (RLS). Only you and people you explicitly share a capability link with can view or edit your trips. Private trip routes are marked{" "}
              <code className="font-tabular rounded bg-[#F7F5EF] px-1.5 py-0.5 text-xs text-[#1F1E1C]">
                noindex, nofollow
              </code>
              .
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E4DA] bg-[#FFFFFF] p-5 space-y-2">
            <h2 className="font-editorial text-lg font-medium text-[#1F1E1C]">
              2. Google Sign-In &amp; Google Drive (<code className="text-xs">drive.file</code>)
            </h2>
            <p>
              When you choose to connect Google Drive, Koto requests only the least-privilege{" "}
              <code className="font-tabular rounded bg-[#F7F5EF] px-1.5 py-0.5 text-xs text-[#1F1E1C]">
                https://www.googleapis.com/auth/drive.file
              </code>{" "}
              and{" "}
              <code className="font-tabular rounded bg-[#F7F5EF] px-1.5 py-0.5 text-xs text-[#1F1E1C]">
                userinfo.email
              </code>{" "}
              scopes. Koto can only access folders and photos it creates inside your{" "}
              <strong>Koto Trips</strong> folder—it never reads or accesses your other personal Drive files. OAuth tokens are encrypted server-side with AES-256-GCM and are never exposed to client code or shared snapshots. You can disconnect at any time from Cloud &amp; Storage settings.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E4DA] bg-[#FFFFFF] p-5 space-y-2">
            <h2 className="font-editorial text-lg font-medium text-[#1F1E1C]">
              3. Zero Ad Tracking &amp; Data Deletion
            </h2>
            <p>
              Koto does not sell your data or run third-party ad trackers. You can delete trips, revoke share links, or disconnect your Google Drive at any time. For questions, contact{" "}
              <a
                href="mailto:manavaggarwal2005@gmail.com"
                className="text-[#C96442] underline underline-offset-2"
              >
                manavaggarwal2005@gmail.com
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
