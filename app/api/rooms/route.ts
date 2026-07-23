import type { NextRequest } from "next/server";
import {
  getCwService,
  hostFromRequest,
  requestJson,
  requireSameOrigin,
  serviceErrorResponse,
} from "@/lib/cw/server";
import { getCwStore } from "@/lib/cw/store";
import { CwServiceError } from "@/lib/cw/service";
import { getMlbProvider } from "@/lib/mlb/providers";

export async function GET(request: NextRequest) {
  try {
    const host = hostFromRequest(request);
    return Response.json({ data: getCwStore().listRoomsForHost(host.id) });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request);
    const host = hostFromRequest(request);
    const body = await requestJson(request);
    if (typeof body.gameId !== "string" || !body.gameId) {
      throw new CwServiceError("invalid_game", "Choose an MLB game.", 400);
    }
    const provider = getMlbProvider();
    const replayOptions = provider.name === "replay" ? { atSeconds: 0 } : {};
    const state = await provider.getGame(body.gameId, replayOptions);
    if (!state) {
      throw new CwServiceError("game_not_found", "That MLB game was not found.", 404);
    }
    const room = getCwService().createRoom(host, {
      name: body.name,
      game: state.game,
    });
    return Response.json({ data: room }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
