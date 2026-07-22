import type { NextRequest } from "next/server";
import { getMlbProvider } from "@/lib/mlb/providers";
import { providerUnavailableResponse } from "../../provider-error";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  const rawCursor = request.nextUrl.searchParams.get("at");
  const atSeconds = rawCursor === null ? undefined : Number(rawCursor);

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
    const game = await provider.getGame(gameId, { atSeconds });

    if (!game) {
      return Response.json(
        { error: { code: "game_not_found", message: "Game not found." } },
        { status: 404 },
      );
    }

    return Response.json(
      {
        data: game,
        meta: { provider: provider.name, generatedAt: new Date().toISOString() },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return providerUnavailableResponse(error);
  }
}
