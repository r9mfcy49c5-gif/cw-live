import type { GameSummary } from "@/lib/mlb/types";
import {
  hashPassword,
  secureId,
  secureToken,
  tokenDigest,
  verifyPassword,
} from "./security";
import { CwStore } from "./store";
import type { HostUser, RoomAccess } from "./types";

const HOST_SESSION_MS = 30 * 24 * 60 * 60 * 1_000;
const GUEST_SESSION_MS = 7 * 24 * 60 * 60 * 1_000;

export class CwServiceError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CwServiceError";
  }
}

function cleanName(value: unknown, label: string, minimum = 2, maximum = 60) {
  if (typeof value !== "string") {
    throw new CwServiceError("invalid_name", `${label} is required.`, 400);
  }
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < minimum || name.length > maximum) {
    throw new CwServiceError(
      "invalid_name",
      `${label} must be ${minimum}–${maximum} characters.`,
      400,
    );
  }
  return name;
}

function cleanEmail(value: unknown) {
  if (typeof value !== "string") {
    throw new CwServiceError("invalid_email", "Enter a valid email address.", 400);
  }
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new CwServiceError("invalid_email", "Enter a valid email address.", 400);
  }
  return email;
}

function cleanPassword(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) {
    throw new CwServiceError(
      "invalid_password",
      "Password must be 8–128 characters.",
      400,
    );
  }
  return value;
}

function cleanAccess(value: unknown): RoomAccess {
  if (value === "invite" || value === "closed") return value;
  throw new CwServiceError("invalid_access", "Choose a valid room access setting.", 400);
}

function asIso(milliseconds: number) {
  return new Date(milliseconds).toISOString();
}

export class CwService {
  constructor(
    private readonly store: CwStore,
    private readonly now: () => number = Date.now,
  ) {}

  async registerHost(input: { name: unknown; email: unknown; password: unknown }) {
    const name = cleanName(input.name, "Name");
    const email = cleanEmail(input.email);
    const password = cleanPassword(input.password);
    if (this.store.getUserByEmail(email)) {
      throw new CwServiceError(
        "email_in_use",
        "An account already exists for this email.",
        409,
      );
    }

    const createdAt = asIso(this.now());
    const passwordFields = await hashPassword(password);
    const user = this.store.createUser({
      id: secureId(),
      email,
      name,
      ...passwordFields,
      createdAt,
    });
    return { user, ...this.createHostSession(user.id) };
  }

  async signInHost(input: { email: unknown; password: unknown }) {
    const email = cleanEmail(input.email);
    const password = cleanPassword(input.password);
    const stored = this.store.getUserByEmail(email);
    const valid = stored
      ? await verifyPassword(password, stored.passwordHash, stored.passwordSalt)
      : false;
    if (!stored || !valid) {
      throw new CwServiceError(
        "invalid_credentials",
        "Email or password is incorrect.",
        401,
      );
    }
    const user = {
      id: stored.id,
      email: stored.email,
      name: stored.name,
      createdAt: stored.createdAt,
    };
    return { user, ...this.createHostSession(user.id) };
  }

  private createHostSession(userId: string) {
    const sessionToken = secureToken();
    const createdAt = this.now();
    const expiresAt = createdAt + HOST_SESSION_MS;
    this.store.createHostSession({
      tokenHash: tokenDigest(sessionToken),
      userId,
      expiresAt: asIso(expiresAt),
      createdAt: asIso(createdAt),
    });
    return { sessionToken, expiresAt: new Date(expiresAt) };
  }

  getHost(sessionToken?: string | null) {
    if (!sessionToken) return null;
    return this.store.getUserByHostSession(
      tokenDigest(sessionToken),
      asIso(this.now()),
    );
  }

  signOutHost(sessionToken?: string | null) {
    if (sessionToken) this.store.deleteHostSession(tokenDigest(sessionToken));
  }

  createRoom(host: HostUser, input: { name: unknown; game: GameSummary }) {
    const name = cleanName(input.name, "Room name", 3, 80);
    const createdAt = asIso(this.now());
    return this.store.createRoom(
      {
        id: secureToken().slice(0, 16),
        name,
        gameId: input.game.id,
        gameDate: input.game.date,
        hostUserId: host.id,
        access: "invite",
        createdAt,
        updatedAt: createdAt,
      },
      host,
      secureId(),
    );
  }

  updateRoom(
    host: HostUser,
    roomId: string,
    input: { name: unknown; access: unknown },
  ) {
    const room = this.store.updateRoom({
      roomId,
      hostUserId: host.id,
      name: cleanName(input.name, "Room name", 3, 80),
      access: cleanAccess(input.access),
      updatedAt: asIso(this.now()),
    });
    if (!room) {
      throw new CwServiceError("room_not_found", "Room not found.", 404);
    }
    return room;
  }

  createInvite(host: HostUser, roomId: string, expiresInHours: unknown) {
    const hours =
      typeof expiresInHours === "number" ? expiresInHours : Number(expiresInHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
      throw new CwServiceError(
        "invalid_expiry",
        "Invite expiry must be between 1 and 168 hours.",
        400,
      );
    }
    const inviteToken = secureToken();
    const createdAt = this.now();
    const expiresAt = createdAt + hours * 60 * 60 * 1_000;
    const created = this.store.createInvite({
      id: secureId(),
      roomId,
      tokenHash: tokenDigest(inviteToken),
      hostUserId: host.id,
      expiresAt: asIso(expiresAt),
      createdAt: asIso(createdAt),
    });
    if (!created) {
      throw new CwServiceError(
        "invite_unavailable",
        "Only the host can invite guests, and the room must be open.",
        403,
      );
    }
    return { inviteToken, expiresAt: new Date(expiresAt) };
  }

  getInviteStatus(inviteToken: string) {
    return this.store.getInviteStatus(
      tokenDigest(inviteToken),
      asIso(this.now()),
    );
  }

  joinInvite(inviteToken: string, displayName: unknown) {
    const status = this.getInviteStatus(inviteToken);
    if (status.state !== "valid" || !status.invite) {
      throw new CwServiceError(
        `invite_${status.state}`,
        status.state === "expired"
          ? "This invite has expired. Ask the host for a new link."
          : status.state === "closed"
            ? "This room is not accepting guests right now."
            : "This invite link is invalid.",
        status.state === "invalid" ? 404 : 410,
      );
    }

    const guestToken = secureToken();
    const joinedAt = this.now();
    const memberId = secureId();
    this.store.joinRoom({
      invite: status.invite,
      memberId,
      displayName: cleanName(displayName, "Display name", 2, 40),
      guestTokenHash: tokenDigest(guestToken),
      sessionExpiresAt: asIso(joinedAt + GUEST_SESSION_MS),
      joinedAt: asIso(joinedAt),
    });
    return {
      guestToken,
      roomId: status.invite.roomId,
      expiresAt: new Date(joinedAt + GUEST_SESSION_MS),
    };
  }

  getRoomViewer(
    roomId: string,
    hostToken?: string | null,
    guestToken?: string | null,
  ) {
    const host = this.getHost(hostToken);
    if (host) {
      const viewer = this.store.getHostViewer(roomId, host.id);
      if (viewer) return viewer;
    }
    if (guestToken) {
      return this.store.getGuestViewer(
        roomId,
        tokenDigest(guestToken),
        asIso(this.now()),
      );
    }
    return null;
  }

  removeMember(host: HostUser, roomId: string, memberId: string) {
    if (!this.store.removeGuestMember(roomId, memberId, host.id)) {
      throw new CwServiceError(
        "member_not_found",
        "Guest member not found or cannot be removed.",
        404,
      );
    }
  }
}
