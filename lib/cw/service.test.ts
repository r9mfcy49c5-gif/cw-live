import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { liveFixture } from "@/lib/mlb/fixtures/live";
import { CwService, CwServiceError } from "./service";
import { CwStore } from "./store";

describe("CwService", () => {
  let store: CwStore;
  let now: number;
  let service: CwService;

  beforeEach(() => {
    store = new CwStore();
    now = Date.parse("2026-07-22T20:00:00.000Z");
    service = new CwService(store, () => now);
  });

  afterEach(() => store.close());

  it("registers and restores a host through an opaque session", async () => {
    const registered = await service.registerHost({
      name: "  Corby   Wilson ",
      email: "CORBY@example.com",
      password: "correct-horse-42",
    });

    expect(registered.user).toMatchObject({
      name: "Corby Wilson",
      email: "corby@example.com",
    });
    expect(registered.sessionToken).not.toContain(registered.user.id);
    expect(service.getHost(registered.sessionToken)).toEqual(registered.user);
    expect(store.getUserByEmail(registered.user.email)?.passwordHash).not.toBe(
      "correct-horse-42",
    );

    service.signOutHost(registered.sessionToken);
    expect(service.getHost(registered.sessionToken)).toBeNull();
  });

  it("rejects duplicate accounts and incorrect credentials", async () => {
    await service.registerHost({
      name: "Corby",
      email: "corby@example.com",
      password: "correct-horse-42",
    });

    await expect(
      service.registerHost({
        name: "Another Corby",
        email: "corby@example.com",
        password: "another-password",
      }),
    ).rejects.toMatchObject({ code: "email_in_use", status: 409 });
    await expect(
      service.signInHost({
        email: "corby@example.com",
        password: "wrong-password",
      }),
    ).rejects.toMatchObject({ code: "invalid_credentials", status: 401 });
  });

  it("persists a hosted room and authorizes only its host", async () => {
    const first = await service.registerHost({
      name: "Corby",
      email: "corby@example.com",
      password: "correct-horse-42",
    });
    const second = await service.registerHost({
      name: "Sam",
      email: "sam@example.com",
      password: "correct-horse-99",
    });
    const room = service.createRoom(first.user, {
      name: "Friday Night Baseball",
      game: liveFixture.summary,
    });

    expect(store.getRoom(room.id)).toEqual(room);
    expect(store.listRoomsForHost(first.user.id)).toEqual([room]);
    expect(store.listMembers(room.id)).toMatchObject([
      { displayName: "Corby", role: "host", userId: first.user.id },
    ]);
    expect(service.getRoomViewer(room.id, first.sessionToken)).toMatchObject({
      isHost: true,
    });
    expect(service.getRoomViewer(room.id, second.sessionToken)).toBeNull();
    expect(() =>
      service.updateRoom(second.user, room.id, {
        name: "Stolen room",
        access: "closed",
      }),
    ).toThrow(CwServiceError);
  });

  it("creates an expiring invite, joins a guest, and lets the host remove them", async () => {
    const host = await service.registerHost({
      name: "Corby",
      email: "corby@example.com",
      password: "correct-horse-42",
    });
    const room = service.createRoom(host.user, {
      name: "Family Baseball",
      game: liveFixture.summary,
    });
    const invite = service.createInvite(host.user, room.id, 24);

    expect(service.getInviteStatus(invite.inviteToken)).toMatchObject({
      state: "valid",
      invite: { roomId: room.id, roomName: room.name, hostName: host.user.name },
    });
    const guest = service.joinInvite(invite.inviteToken, "  Uncle   Mike ");
    const viewer = service.getRoomViewer(room.id, null, guest.guestToken);
    expect(viewer).toMatchObject({
      isHost: false,
      member: { displayName: "Uncle Mike", role: "guest" },
    });

    service.removeMember(host.user, room.id, viewer!.member.id);
    expect(service.getRoomViewer(room.id, null, guest.guestToken)).toBeNull();
    expect(store.listMembers(room.id)).toHaveLength(1);
  });

  it("shows clear expired and closed invite states", async () => {
    const host = await service.registerHost({
      name: "Corby",
      email: "corby@example.com",
      password: "correct-horse-42",
    });
    const room = service.createRoom(host.user, {
      name: "Family Baseball",
      game: liveFixture.summary,
    });
    const expiredInvite = service.createInvite(host.user, room.id, 1);
    now += 61 * 60 * 1_000;
    expect(service.getInviteStatus(expiredInvite.inviteToken).state).toBe("expired");
    expect(() => service.joinInvite(expiredInvite.inviteToken, "Mike")).toThrow(
      /expired/,
    );

    const activeInvite = service.createInvite(host.user, room.id, 24);
    service.updateRoom(host.user, room.id, {
      name: room.name,
      access: "closed",
    });
    expect(service.getInviteStatus(activeInvite.inviteToken).state).toBe("closed");
  });
});
