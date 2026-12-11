import { NextResponse } from "next/server";
import { FxRateQuerySchema } from "@/types/contracts";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = FxRateQuerySchema.safeParse({
    from: url.searchParams.get("from") ?? "",
    to: url.searchParams.get("to") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid currency query parameters", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { from, to } = parsed.data;
  if (from === to) {
    return NextResponse.json({
      from,
      to,
      rate: 1,
      date: new Date().toISOString().slice(0, 10),
      source: "identity",
      fallback: false,
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(
      `https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        next: { revalidate: 3600 },
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        from,
        to,
        rate: null,
        source: "fallback",
        fallback: true,
        error: `FX provider returned ${res.status}`,
      });
    }

    const json = (await res.json()) as {
      date?: string;
      rates?: Record<string, number>;
    };
    const rate = json.rates?.[to];

    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
      return NextResponse.json({
        from,
        to,
        rate: null,
        source: "fallback",
        fallback: true,
        error: `Rate not available for ${from} -> ${to}`,
      });
    }

    return NextResponse.json({
      from,
      to,
      rate,
      date: json.date ?? new Date().toISOString().slice(0, 10),
      source: "frankfurter",
      fallback: false,
    });
  } catch {
    return NextResponse.json({
      from,
      to,
      rate: null,
      source: "fallback",
      fallback: true,
      error: "Live rate lookup timed out or is offline",
    });
  } finally {
    clearTimeout(timeout);
  }
}
