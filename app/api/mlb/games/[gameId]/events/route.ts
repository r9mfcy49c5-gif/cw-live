import type { NextRequest } from "next/server";
import { getMlbProvider } from "@/lib/mlb/providers";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  const rawSequence = request.nextUrl.searchParams.get("after");
  const afterSequence = rawSequence === null ? 0 : Number(rawSequence);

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

  const provider = getMlbProvider();
  const game = await provider.getGame(gameId);

  if (!game) {
    return Response.json(
      { error: { code: "game_not_found", message: "Game not found." } },
      { status: 404 },
    );
  }

  const events = await provider.getEvents(gameId, afterSequence);

  return Response.json(
    {
      data: events,
      meta: {
        provider: provider.name,
        gameId,
        afterSequence,
        generatedAt: new Date().toISOString(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
