import { NextResponse } from "next/server";
import { createDestination } from "@/lib/repositories/destinationRepository";
import { CreateDestinationSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateDestinationSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const destination = await createDestination(auth.supabase, parsed.data);
    return NextResponse.json({ destination }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
