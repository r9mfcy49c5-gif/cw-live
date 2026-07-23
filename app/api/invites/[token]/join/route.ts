import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  getCwService,
  requestJson,
  requireSameOrigin,
  serviceErrorResponse,
  setGuestSessionCookie,
} from "@/lib/cw/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    requireSameOrigin(request);
    const { token } = await params;
    const body = await requestJson(request);
    const result = getCwService().joinInvite(token, body.displayName);
    const response = NextResponse.json({
      data: { roomId: result.roomId, path: `/experiences/${result.roomId}` },
    });
    setGuestSessionCookie(response, result.guestToken, result.expiresAt);
    return response;
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
