import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import type {
  ExperienceRoom,
  HostUser,
  InviteStatus,
  RoomAccess,
  RoomInvite,
  RoomMember,
  RoomViewer,
  StoredUser,
} from "./types";

type SqlRow = Record<string, SQLOutputValue>;

function stringValue(row: SqlRow, key: string) {
  return String(row[key]);
}

function nullableString(row: SqlRow, key: string) {
  const value = row[key];
  return value === null || value === undefined ? null : String(value);
}

function userFromRow(row: SqlRow): StoredUser {
  return {
    id: stringValue(row, "id"),
    email: stringValue(row, "email"),
    name: stringValue(row, "name"),
    passwordHash: stringValue(row, "password_hash"),
    passwordSalt: stringValue(row, "password_salt"),
    createdAt: stringValue(row, "created_at"),
  };
}

function publicUser(user: StoredUser): HostUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  };
}

function roomFromRow(row: SqlRow): ExperienceRoom {
  return {
    id: stringValue(row, "id"),
    name: stringValue(row, "name"),
    gameId: stringValue(row, "game_id"),
    gameDate: stringValue(row, "game_date"),
    hostUserId: stringValue(row, "host_user_id"),
    access: stringValue(row, "access") as RoomAccess,
    createdAt: stringValue(row, "created_at"),
    updatedAt: stringValue(row, "updated_at"),
  };
}

function memberFromRow(row: SqlRow): RoomMember {
  return {
    id: stringValue(row, "id"),
    roomId: stringValue(row, "room_id"),
    userId: nullableString(row, "user_id"),
    displayName: stringValue(row, "display_name"),
    role: stringValue(row, "role") as RoomMember["role"],
    joinedAt: stringValue(row, "joined_at"),
  };
}

function inviteFromRow(row: SqlRow): RoomInvite {
  return {
    id: stringValue(row, "id"),
    roomId: stringValue(row, "room_id"),
    roomName: stringValue(row, "room_name"),
    hostName: stringValue(row, "host_name"),
    gameId: stringValue(row, "game_id"),
    tokenHash: stringValue(row, "token_hash"),
    expiresAt: stringValue(row, "expires_at"),
    createdAt: stringValue(row, "created_at"),
  };
}

export class CwStore {
  private readonly database: DatabaseSync;

  constructor(databasePath = ":memory:") {
    if (databasePath !== ":memory:") {
      mkdirSync(path.dirname(databasePath), { recursive: true });
    }
    this.database = new DatabaseSync(databasePath, { timeout: 5_000 });
    this.database.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
    this.migrate();
  }

  close() {
    this.database.close();
  }

  private migrate() {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS host_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        game_id TEXT NOT NULL,
        game_date TEXT NOT NULL,
        host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        access TEXT NOT NULL CHECK (access IN ('invite', 'closed')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS room_members (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('host', 'guest')),
        joined_at TEXT NOT NULL,
        UNIQUE (room_id, user_id)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS room_invites (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS guest_sessions (
        token_hash TEXT PRIMARY KEY,
        member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE INDEX IF NOT EXISTS rooms_host_idx ON rooms(host_user_id);
      CREATE INDEX IF NOT EXISTS members_room_idx ON room_members(room_id);
      CREATE INDEX IF NOT EXISTS guest_member_idx ON guest_sessions(member_id);
    `);
  }

  createUser(input: StoredUser) {
    this.database.prepare(`
      INSERT INTO users (id, email, name, password_hash, password_salt, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      input.id,
      input.email,
      input.name,
      input.passwordHash,
      input.passwordSalt,
      input.createdAt,
    );
    return publicUser(input);
  }

  getUserByEmail(email: string) {
    const row = this.database
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email) as SqlRow | undefined;
    return row ? userFromRow(row) : null;
  }

  createHostSession(input: {
    tokenHash: string;
    userId: string;
    expiresAt: string;
    createdAt: string;
  }) {
    this.database.prepare(`
      INSERT INTO host_sessions (token_hash, user_id, expires_at, created_at)
      VALUES (?, ?, ?, ?)
    `).run(input.tokenHash, input.userId, input.expiresAt, input.createdAt);
  }

  getUserByHostSession(tokenHash: string, now: string) {
    const row = this.database.prepare(`
      SELECT users.*
      FROM host_sessions
      JOIN users ON users.id = host_sessions.user_id
      WHERE host_sessions.token_hash = ? AND host_sessions.expires_at > ?
    `).get(tokenHash, now) as SqlRow | undefined;
    return row ? publicUser(userFromRow(row)) : null;
  }

  deleteHostSession(tokenHash: string) {
    this.database
      .prepare("DELETE FROM host_sessions WHERE token_hash = ?")
      .run(tokenHash);
  }

  createRoom(input: ExperienceRoom, host: HostUser, hostMemberId: string) {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      this.database.prepare(`
        INSERT INTO rooms (
          id, name, game_id, game_date, host_user_id, access, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        input.id,
        input.name,
        input.gameId,
        input.gameDate,
        input.hostUserId,
        input.access,
        input.createdAt,
        input.updatedAt,
      );
      this.database.prepare(`
        INSERT INTO room_members (
          id, room_id, user_id, display_name, role, joined_at
        ) VALUES (?, ?, ?, ?, 'host', ?)
      `).run(hostMemberId, input.id, host.id, host.name, input.createdAt);
      this.database.exec("COMMIT");
      return input;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  getRoom(roomId: string) {
    const row = this.database
      .prepare("SELECT * FROM rooms WHERE id = ?")
      .get(roomId) as SqlRow | undefined;
    return row ? roomFromRow(row) : null;
  }

  listRoomsForHost(hostUserId: string) {
    return this.database
      .prepare("SELECT * FROM rooms WHERE host_user_id = ? ORDER BY updated_at DESC")
      .all(hostUserId)
      .map(roomFromRow);
  }

  updateRoom(input: {
    roomId: string;
    hostUserId: string;
    name: string;
    access: RoomAccess;
    updatedAt: string;
  }) {
    const result = this.database.prepare(`
      UPDATE rooms SET name = ?, access = ?, updated_at = ?
      WHERE id = ? AND host_user_id = ?
    `).run(
      input.name,
      input.access,
      input.updatedAt,
      input.roomId,
      input.hostUserId,
    );
    return Number(result.changes) === 1 ? this.getRoom(input.roomId) : null;
  }

  listMembers(roomId: string) {
    return this.database
      .prepare(`
        SELECT * FROM room_members
        WHERE room_id = ?
        ORDER BY CASE role WHEN 'host' THEN 0 ELSE 1 END, joined_at ASC
      `)
      .all(roomId)
      .map(memberFromRow);
  }

  getHostViewer(roomId: string, userId: string): RoomViewer | null {
    const row = this.database.prepare(`
      SELECT * FROM room_members
      WHERE room_id = ? AND user_id = ? AND role = 'host'
    `).get(roomId, userId) as SqlRow | undefined;
    return row ? { member: memberFromRow(row), isHost: true } : null;
  }

  getGuestViewer(roomId: string, tokenHash: string, now: string): RoomViewer | null {
    const row = this.database.prepare(`
      SELECT room_members.*
      FROM guest_sessions
      JOIN room_members ON room_members.id = guest_sessions.member_id
      WHERE guest_sessions.token_hash = ?
        AND guest_sessions.expires_at > ?
        AND room_members.room_id = ?
        AND room_members.role = 'guest'
    `).get(tokenHash, now, roomId) as SqlRow | undefined;
    return row ? { member: memberFromRow(row), isHost: false } : null;
  }

  createInvite(input: {
    id: string;
    roomId: string;
    tokenHash: string;
    hostUserId: string;
    expiresAt: string;
    createdAt: string;
  }) {
    const result = this.database.prepare(`
      INSERT INTO room_invites (
        id, room_id, token_hash, created_by, expires_at, created_at
      )
      SELECT ?, rooms.id, ?, ?, ?, ? FROM rooms
      WHERE rooms.id = ? AND rooms.host_user_id = ? AND rooms.access = 'invite'
    `).run(
      input.id,
      input.tokenHash,
      input.hostUserId,
      input.expiresAt,
      input.createdAt,
      input.roomId,
      input.hostUserId,
    );
    return Number(result.changes) === 1;
  }

  getInviteStatus(tokenHash: string, now: string): InviteStatus {
    const row = this.database.prepare(`
      SELECT room_invites.*, rooms.name AS room_name, rooms.game_id,
        rooms.access, users.name AS host_name
      FROM room_invites
      JOIN rooms ON rooms.id = room_invites.room_id
      JOIN users ON users.id = room_invites.created_by
      WHERE room_invites.token_hash = ?
    `).get(tokenHash) as SqlRow | undefined;
    if (!row) return { state: "invalid", invite: null };

    const invite = inviteFromRow(row);
    if (String(row.access) === "closed") return { state: "closed", invite };
    if (invite.expiresAt <= now) return { state: "expired", invite };
    return { state: "valid", invite };
  }

  joinRoom(input: {
    invite: RoomInvite;
    memberId: string;
    displayName: string;
    guestTokenHash: string;
    sessionExpiresAt: string;
    joinedAt: string;
  }) {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      this.database.prepare(`
        INSERT INTO room_members (
          id, room_id, user_id, display_name, role, joined_at
        ) VALUES (?, ?, NULL, ?, 'guest', ?)
      `).run(
        input.memberId,
        input.invite.roomId,
        input.displayName,
        input.joinedAt,
      );
      this.database.prepare(`
        INSERT INTO guest_sessions (token_hash, member_id, expires_at, created_at)
        VALUES (?, ?, ?, ?)
      `).run(
        input.guestTokenHash,
        input.memberId,
        input.sessionExpiresAt,
        input.joinedAt,
      );
      this.database.exec("COMMIT");
      return input.memberId;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  removeGuestMember(roomId: string, memberId: string, hostUserId: string) {
    const result = this.database.prepare(`
      DELETE FROM room_members
      WHERE id = ? AND room_id = ? AND role = 'guest'
        AND EXISTS (
          SELECT 1 FROM rooms
          WHERE rooms.id = room_members.room_id AND rooms.host_user_id = ?
        )
    `).run(memberId, roomId, hostUserId);
    return Number(result.changes) === 1;
  }
}

function defaultDatabasePath() {
  const configured = process.env.CW_LIVE_DATABASE_PATH?.trim();
  return configured || path.join(process.cwd(), "data", "cw-live.sqlite");
}

declare global {
  var __cwLiveStore: CwStore | undefined;
}

export function getCwStore() {
  globalThis.__cwLiveStore ??= new CwStore(defaultDatabasePath());
  return globalThis.__cwLiveStore;
}
