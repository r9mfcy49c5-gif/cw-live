import type { NextRequest } from "next/server";
import {
  getCwService,
  hostFromRequest,
  requestJson,
  requireSameOrigin,
  serviceErrorResponse,
} from "@/lib/cw/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    requireSameOrigin(request);
    const host = hostFromRequest(request);
    const { roomId } = await params;
    const body = await requestJson(request);
    const invite = getCwService().createInvite(
      host,
      roomId,
      body.expiresInHours,
    );
    return Response.json(
      {
        data: {
          path: `/join/${invite.inviteToken}`,
          expiresAt: invite.expiresAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
