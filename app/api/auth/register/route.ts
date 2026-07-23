import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  getCwService,
  requestJson,
  requireSameOrigin,
  serviceErrorResponse,
  setHostSessionCookie,
} from "@/lib/cw/server";

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request);
    const body = await requestJson(request);
    const result = await getCwService().registerHost({
      name: body.name,
      email: body.email,
      password: body.password,
    });
    const response = NextResponse.json({ data: { user: result.user } }, { status: 201 });
    setHostSessionCookie(response, result.sessionToken, result.expiresAt);
    return response;
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
