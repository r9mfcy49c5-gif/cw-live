import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "../auth/register/route";
import { POST as createRoom } from "./route";
import { PATCH as updateRoom } from "./[roomId]/route";
import { POST as createInvite } from "./[roomId]/invites/route";
import { POST as joinInvite } from "../invites/[token]/join/route";
import { CwStore } from "@/lib/cw/store";

const origin = "http://cw.local";

function request(
  path: string,
  body: Record<string, unknown>,
  options: { method?: string; cookie?: string } = {},
) {
  return new NextRequest(`${origin}${path}`, {
    method: options.method ?? "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      ...(options.cookie ? { Cookie: options.cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

function responseCookie(response: Response, name: string) {
  const header = response.headers.get("set-cookie") ?? "";
  const match = header.match(new RegExp(`${name}=([^;]+)`));
  return match ? `${name}=${match[1]}` : "";
}

describe("experience route handlers", () => {
  let store: CwStore;
  let hostCookie: string;

  beforeEach(async () => {
    store = new CwStore();
    globalThis.__cwLiveStore = store;
    const response = await register(
      request("/api/auth/register", {
        name: "Corby",
        email: "corby@example.com",
        password: "correct-horse-42",
      }),
    );
    hostCookie = responseCookie(response, "cw_host_session");
    expect(response.status).toBe(201);
    expect(hostCookie).not.toBe("");
  });

  afterEach(() => {
    store.close();
    globalThis.__cwLiveStore = undefined;
  });

  it("creates a persistent room for the signed-in host", async () => {
    const response = await createRoom(
      request(
        "/api/rooms",
        { name: "West Coast Watch Party", gameId: "cw-mlb-20260722-lad-sf" },
        { cookie: hostCookie },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data).toMatchObject({
      name: "West Coast Watch Party",
      gameId: "cw-mlb-20260722-lad-sf",
      access: "invite",
    });
    expect(store.getRoom(body.data.id)).toEqual(body.data);
  });

  it("requires authentication before changing room settings", async () => {
    const response = await updateRoom(
      request(
        "/api/rooms/missing",
        { name: "Nope", access: "closed" },
        { method: "PATCH" },
      ),
      { params: Promise.resolve({ roomId: "missing" }) },
    );
    expect(response.status).toBe(401);
  });

  it("creates an invite and joins a guest without a host account", async () => {
    const roomResponse = await createRoom(
      request(
        "/api/rooms",
        { name: "Family Baseball", gameId: "cw-mlb-20260722-bos-nyy" },
        { cookie: hostCookie },
      ),
    );
    const room = (await roomResponse.json()).data as { id: string };
    const inviteResponse = await createInvite(
      request(
        `/api/rooms/${room.id}/invites`,
        { expiresInHours: 24 },
        { cookie: hostCookie },
      ),
      { params: Promise.resolve({ roomId: room.id }) },
    );
    const invite = (await inviteResponse.json()).data as { path: string };
    const token = invite.path.split("/").at(-1)!;
    const joinResponse = await joinInvite(
      request(`/api/invites/${token}/join`, { displayName: "Uncle Mike" }),
      { params: Promise.resolve({ token }) },
    );

    expect(inviteResponse.status).toBe(201);
    expect(joinResponse.status).toBe(200);
    expect(responseCookie(joinResponse, "cw_guest_session")).not.toBe("");
    expect(store.listMembers(room.id).map((member) => member.displayName)).toEqual([
      "Corby",
      "Uncle Mike",
    ]);
  });
});
