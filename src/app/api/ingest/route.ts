import { NextResponse } from "next/server";
import { ingestInput } from "@/lib/ingestion/orchestrator";
import { IngestRequestSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, IngestRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await ingestInput({
      input: parsed.data.input,
      manualCaption: parsed.data.manualCaption,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return errorResponse(err);
  }
}
