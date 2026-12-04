import { NextResponse } from "next/server";
import { z } from "zod";
import { updateTransitSegment } from "@/lib/repositories/timelineRepository";
import { TRANSIT_MODES } from "@/types/domain";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../_utils";

const PatchTransitSegmentSchema = z.object({
  mode: z.enum(TRANSIT_MODES).optional(),
  duration_min: z.number().int().min(0).max(2880).nullable().optional(),
  distance_m: z.number().int().min(0).nullable().optional(),
  line_name: z.string().max(160).nullable().optional(),
  cost_amount: z.number().min(0).nullable().optional(),
  cost_currency: z.string().trim().min(3).max(6).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  is_manual_override: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, PatchTransitSegmentSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { id } = await context.params;
    const segment = await updateTransitSegment(auth.supabase, id, parsed.data);
    return NextResponse.json({ segment });
  } catch (err) {
    return errorResponse(err);
  }
}
