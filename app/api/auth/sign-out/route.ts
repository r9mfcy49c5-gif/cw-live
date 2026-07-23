import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  clearHostSessionCookie,
  getCwService,
  HOST_SESSION_COOKIE,
  requireSameOrigin,
  serviceErrorResponse,
} from "@/lib/cw/server";

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request);
    getCwService().signOutHost(
      request.cookies.get(HOST_SESSION_COOKIE)?.value,
    );
    const response = NextResponse.json({ data: { signedOut: true } });
    clearHostSessionCookie(response);
    return response;
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
