import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { CwService, CwServiceError } from "./service";
import { getCwStore } from "./store";

export const HOST_SESSION_COOKIE = "cw_host_session";
export const GUEST_SESSION_COOKIE = "cw_guest_session";

export function getCwService() {
  return new CwService(getCwStore());
}

export async function getCurrentHost() {
  const cookieStore = await cookies();
  return getCwService().getHost(cookieStore.get(HOST_SESSION_COOKIE)?.value);
}

export async function getCurrentRoomViewer(roomId: string) {
  const cookieStore = await cookies();
  return getCwService().getRoomViewer(
    roomId,
    cookieStore.get(HOST_SESSION_COOKIE)?.value,
    cookieStore.get(GUEST_SESSION_COOKIE)?.value,
  );
}

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  };
}

export function setHostSessionCookie(
  response: NextResponse,
  token: string,
  expires: Date,
) {
  response.cookies.set(HOST_SESSION_COOKIE, token, cookieOptions(expires));
}

export function clearHostSessionCookie(response: NextResponse) {
  response.cookies.set(HOST_SESSION_COOKIE, "", cookieOptions(new Date(0)));
}

export function setGuestSessionCookie(
  response: NextResponse,
  token: string,
  expires: Date,
) {
  response.cookies.set(GUEST_SESSION_COOKIE, token, cookieOptions(expires));
}

export function requireSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    throw new CwServiceError(
      "invalid_origin",
      "This request could not be verified.",
      403,
    );
  }
}

export function hostFromRequest(request: NextRequest) {
  const host = getCwService().getHost(
    request.cookies.get(HOST_SESSION_COOKIE)?.value,
  );
  if (!host) {
    throw new CwServiceError("authentication_required", "Sign in as a host.", 401);
  }
  return host;
}

export function serviceErrorResponse(error: unknown) {
  if (error instanceof CwServiceError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  return Response.json(
    { error: { code: "unexpected_error", message: "Something went wrong." } },
    { status: 500 },
  );
}

export async function requestJson(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    throw new CwServiceError("invalid_json", "Enter valid request data.", 400);
  }
}
