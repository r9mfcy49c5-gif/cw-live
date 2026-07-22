import type { NextRequest } from "next/server";
import { getMlbProvider } from "@/lib/mlb/providers";
import { providerUnavailableResponse } from "../../../provider-error";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  const rawSequence = request.nextUrl.searchParams.get("after");
  const rawCursor = request.nextUrl.searchParams.get("at");
  const afterSequence = rawSequence === null ? 0 : Number(rawSequence);
  const atSeconds = rawCursor === null ? undefined : Number(rawCursor);

  if (!Number.isInteger(afterSequence) || afterSequence < 0) {
    return Response.json(
      {
        error: {
          code: "invalid_event_cursor",
          message: "after must be a non-negative integer.",
        },
      },
      { status: 400 },
    );
  }

  if (
    atSeconds !== undefined &&
    (!Number.isFinite(atSeconds) || atSeconds < 0)
  ) {
    return Response.json(
      {
        error: {
          code: "invalid_replay_cursor",
          message: "at must be a non-negative number of seconds.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const provider = getMlbProvider();
    const game = await provider.getGame(gameId);

    if (!game) {
      return Response.json(
        { error: { code: "game_not_found", message: "Game not found." } },
        { status: 404 },
      );
    }

    const events = await provider.getEvents(gameId, {
      afterSequence,
      atSeconds,
    });

    return Response.json(
      {
        data: events,
        meta: {
          provider: provider.name,
          gameId,
          afterSequence,
          atSeconds,
          generatedAt: new Date().toISOString(),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return providerUnavailableResponse(error);
  }
}
