import type { NextRequest } from "next/server";
import {
  getCwService,
  hostFromRequest,
  requestJson,
  requireSameOrigin,
  serviceErrorResponse,
} from "@/lib/cw/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    requireSameOrigin(request);
    const host = hostFromRequest(request);
    const { roomId } = await params;
    const body = await requestJson(request);
    const room = getCwService().updateRoom(host, roomId, {
      name: body.name,
      access: body.access,
    });
    return Response.json({ data: room });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
