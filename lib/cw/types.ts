export type RoomAccess = "invite" | "closed";

export interface HostUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface StoredUser extends HostUser {
  passwordHash: string;
  passwordSalt: string;
}

export interface ExperienceRoom {
  id: string;
  name: string;
  gameId: string;
  gameDate: string;
  hostUserId: string;
  access: RoomAccess;
  createdAt: string;
  updatedAt: string;
}

export type MemberRole = "host" | "guest";

export interface RoomMember {
  id: string;
  roomId: string;
  userId: string | null;
  displayName: string;
  role: MemberRole;
  joinedAt: string;
}

export interface RoomInvite {
  id: string;
  roomId: string;
  roomName: string;
  hostName: string;
  gameId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
}

export type InviteState = "valid" | "expired" | "closed" | "invalid";

export interface InviteStatus {
  state: InviteState;
  invite: RoomInvite | null;
}

export interface RoomViewer {
  member: RoomMember;
  isHost: boolean;
}
