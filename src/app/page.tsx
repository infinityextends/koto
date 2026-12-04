import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Compass,
  Layers,
  Lock,
  Sparkles,
  Train,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export default async function HomePage() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/dashboard");
    }
  } catch {
    // Allow landing page to render when Supabase env vars are not yet configured.
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1F1E1C]">
      <header className="border-b border-[#E8E4DA] bg-[#FAF9F5]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-editorial text-xl font-medium text-[#1F1E1C]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#C96442] text-sm font-sans font-semibold text-[#FFFFFF]">
              K
            </span>
            <span>Koto</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-[12px] px-3.5 py-2 text-sm font-medium text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#C96442] px-4 py-2 text-sm font-medium text-[#FFFFFF] shadow-[0_1px_2px_rgba(31,30,28,0.08)] transition-colors hover:bg-[#B55434]"
            >
              <span>Start planning</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Badge variant="accent" className="mb-4">
              <Lock className="h-3 w-3" strokeWidth={1.5} />
              <span>Private by default · Modular itinerary studio</span>
            </Badge>

            <h1 className="font-editorial text-4xl font-medium tracking-tight text-[#1F1E1C] sm:text-5xl leading-[1.12]">
              Travel planning that feels like an{" "}
              <span className="italic text-[#C96442]">editorial notebook</span>,
              not a spreadsheet.
            </h1>

            <p className="mt-5 max-w-xl text-base text-[#5C5952] leading-relaxed sm:text-lg">
              Koto separates inspiration capture from chronological scheduling.
              Save links into your Place Vault, organize multi-city journeys in
              collapsible tiers, and compose each day with live transit
              connectors.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-[12px] bg-[#C96442] px-5 text-sm font-medium text-[#FFFFFF] shadow-[0_1px_2px_rgba(31,30,28,0.08)] transition-colors hover:bg-[#B55434]"
              >
                <span>Open your workspace</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-[#DDD8CC] bg-[#FFFFFF] px-5 text-sm font-medium text-[#1F1E1C] transition-colors hover:bg-[#EFECE3]"
              >
                <Sparkles className="h-4 w-4 text-[#C96442]" strokeWidth={1.5} />
                <span>Try the Demo Japan Trip</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-[#E8E4DA] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#E8E4DA] bg-[#F9EAE4] text-lg">
                    🍁
                  </div>
                  <div>
                    <h2 className="font-editorial text-lg font-medium text-[#1F1E1C]">
                      Japan Autumn
                    </h2>
                    <p className="font-tabular text-xs text-[#8C887E]">
                      Nov 12–24 · 3 Cities · 18 Blocks
                    </p>
                  </div>
                </div>
                <Badge variant="subtle">Private</Badge>
              </div>

              <div className="mt-4 space-y-3">
                <div className="rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-base font-medium text-[#1F1E1C]">
                      Tokyo · 4 Days
                    </span>
                    <span className="font-tabular text-xs text-[#8C887E]">
                      ¥32,400
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge category="sightseeing">Meiji Jingu</Badge>
                    <Badge category="cafe">Koffee Mameya</Badge>
                    <Badge category="food">Afuri Ramen</Badge>
                  </div>
                </div>

                <div className="flex justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE0E6] bg-[#EDF3F5] px-3 py-1 text-[11px] font-medium text-[#3B6073]">
                    <Train className="h-3 w-3" strokeWidth={1.5} />
                    <span>Nozomi Shinkansen · 2h 15m</span>
                  </span>
                </div>

                <div className="rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-base font-medium text-[#1F1E1C]">
                      Kyoto · 3 Days
                    </span>
                    <span className="font-tabular text-xs text-[#8C887E]">
                      ¥28,900
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge category="nature">Arashiyama</Badge>
                    <Badge category="stay">Ryokan Stay</Badge>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>

        <section className="mt-16 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Card subtle className="p-5">
            <Compass className="h-5 w-5 text-[#C96442]" strokeWidth={1.5} />
            <h3 className="mt-3 font-editorial text-lg font-medium text-[#1F1E1C]">
              Universal Place Vault
            </h3>
            <p className="mt-1.5 text-sm text-[#5C5952] leading-relaxed">
              Paste Google Maps links, Instagram Reels, or travel articles.
              Keep inspiration tidy until you are ready to schedule.
            </p>
          </Card>

          <Card subtle className="p-5">
            <Layers className="h-5 w-5 text-[#C96442]" strokeWidth={1.5} />
            <h3 className="mt-3 font-editorial text-lg font-medium text-[#1F1E1C]">
              4-Tier Collapsible Tree
            </h3>
            <p className="mt-1.5 text-sm text-[#5C5952] leading-relaxed">
              Zoom smoothly from Country to City to Day Timeline Studio with
              first-class transit connectors between every stop.
            </p>
          </Card>

          <Card subtle className="p-5">
            <Lock className="h-5 w-5 text-[#C96442]" strokeWidth={1.5} />
            <h3 className="mt-3 font-editorial text-lg font-medium text-[#1F1E1C]">
              Private by Default
            </h3>
            <p className="mt-1.5 text-sm text-[#5C5952] leading-relaxed">
              Protected by Row-Level Security, hidden from search engines, and
              shared only through revocable capability links.
            </p>
          </Card>
        </section>
      </main>
    </div>
  );
}
