import { NextResponse } from "next/server";
import { createBlock } from "@/lib/repositories/blockRepository";
import { CreatePlaceBlockSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreatePlaceBlockSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const block = await createBlock(auth.supabase, auth.user.id, parsed.data);
    return NextResponse.json({ block }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
