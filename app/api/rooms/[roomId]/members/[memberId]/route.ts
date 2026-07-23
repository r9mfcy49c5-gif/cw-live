import type { NextRequest } from "next/server";
import {
  getCwService,
  hostFromRequest,
  requireSameOrigin,
  serviceErrorResponse,
} from "@/lib/cw/server";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string; memberId: string }> },
) {
  try {
    requireSameOrigin(request);
    const host = hostFromRequest(request);
    const { roomId, memberId } = await params;
    getCwService().removeMember(host, roomId, memberId);
    return Response.json({ data: { removed: true } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
