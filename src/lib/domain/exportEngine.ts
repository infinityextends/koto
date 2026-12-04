import { formatCurrency } from "./budgetEngine";
import { sortBySortKey } from "./timelineEngine";
import type { DayWithTimeline, TripWithTree } from "@/types/domain";

function formatDaySection(
  day: DayWithTimeline,
  defaultCurrency: string,
  headingLevel: "##" | "###" = "###"
): string {
  const lines: string[] = [];
  const datePart = day.date ? ` (${day.date})` : "";
  lines.push(`${headingLevel} Day ${day.day_number}: ${day.title}${datePart}`);

  if (day.summary_notes) {
    lines.push("", day.summary_notes);
  }

  const items = sortBySortKey(day.items);
  if (items.length === 0) {
    lines.push("", "_No stops scheduled yet._");
    return lines.join("\n");
  }

  const segmentByPair = new Map(
    day.transit_segments.map((seg) => [
      `${seg.from_item_id}->${seg.to_item_id}`,
      seg,
    ])
  );

  lines.push("");
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const timeLabel = item.start_time ? item.start_time.slice(0, 5) : "TBD";
    const costLabel =
      item.block.cost_amount !== null && item.block.cost_amount !== undefined
        ? ` · ${formatCurrency(
            item.block.cost_amount,
            item.block.cost_currency || defaultCurrency
          )}`
        : "";
    lines.push(
      `${i + 1}. **${timeLabel}** (${item.duration_min}m) — **${item.block.title}** [${item.block.category}]${costLabel}`
    );
    if (item.block.address) {
      lines.push(`   - Address: ${item.block.address}`);
    }
    if (item.slot_notes || item.block.notes) {
      lines.push(`   - Notes: ${item.slot_notes ?? item.block.notes}`);
    }
    if (item.block.source_links.length > 0) {
      const links = item.block.source_links
        .map((l) => `[${l.title || l.platform}](${l.url})`)
        .join(", ");
      lines.push(`   - Sources: ${links}`);
    }

    if (i < items.length - 1) {
      const next = items[i + 1];
      const seg = segmentByPair.get(`${item.id}->${next.id}`);
      if (seg) {
        const dur = seg.duration_min !== null ? `${seg.duration_min}m` : "—";
        const line = seg.line_name ? ` (${seg.line_name})` : "";
        const fare =
          seg.cost_amount !== null && seg.cost_amount !== undefined
            ? ` · ${formatCurrency(
                seg.cost_amount,
                seg.cost_currency || defaultCurrency
              )}`
            : "";
        lines.push(`   - ↳ *Transit (${seg.mode}${line}): ${dur}${fare}*`);
      }
    }
  }

  return lines.join("\n");
}

/**
 * Serializes a single Day into clean Markdown.
 */
export function exportDayToMarkdown(
  tripTitle: string,
  destinationName: string,
  day: DayWithTimeline,
  defaultCurrency = "USD"
): string {
  const header = `# ${tripTitle} — ${destinationName}\n`;
  return `${header}\n${formatDaySection(day, defaultCurrency, "##")}\n`;
}

/**
 * Serializes an entire Trip (Country -> City -> Day -> Timeline) into clean Markdown.
 */
export function exportTripToMarkdown(trip: TripWithTree): string {
  const lines: string[] = [];
  lines.push(`# ${trip.cover_emoji} ${trip.title}`);
  if (trip.subtitle) {
    lines.push(`_${trip.subtitle}_`);
  }
  if (trip.start_date || trip.end_date) {
    lines.push(
      `\n**Dates:** ${trip.start_date ?? "?"} → ${trip.end_date ?? "?"}`
    );
  }

  const destinations = sortBySortKey(trip.destinations);
  for (const dest of destinations) {
    lines.push("", `## ${dest.name}${dest.region ? ` (${dest.region})` : ""}`);
    if (dest.arrival_transit_summary) {
      lines.push(`*Arrival:* ${dest.arrival_transit_summary}`);
    }
    if (dest.notes) {
      lines.push("", dest.notes);
    }

    const days = sortBySortKey(dest.days);
    for (const day of days) {
      lines.push("", formatDaySection(day, trip.default_currency, "###"));
    }
  }

  const scheduledIds = new Set(
    trip.destinations.flatMap((d) =>
      d.days.flatMap((day) => day.items.map((item) => item.block_id))
    )
  );
  const unscheduled = trip.place_blocks.filter((b) => !scheduledIds.has(b.id));
  if (unscheduled.length > 0) {
    lines.push("", "## Place Vault (Unscheduled)");
    for (const block of unscheduled) {
      lines.push(`- **${block.title}** [${block.category}]`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function exportTripToJson(trip: TripWithTree): string {
  return JSON.stringify(trip, null, 2);
}

export function exportDayToJson(day: DayWithTimeline): string {
  return JSON.stringify(day, null, 2);
}
