import { NextResponse } from "next/server";
import { createDay } from "@/lib/repositories/dayRepository";
import { CreateDaySchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateDaySchema);
  if (!parsed.ok) return parsed.response;

  try {
    const day = await createDay(auth.supabase, parsed.data);
    return NextResponse.json({ day }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
