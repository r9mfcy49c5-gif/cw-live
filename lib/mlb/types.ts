export const GAME_STATES = [
  "scheduled",
  "warmup",
  "live",
  "delayed",
  "suspended",
  "final",
  "canceled",
  "stale",
  "unavailable",
] as const;

export type GameState = (typeof GAME_STATES)[number];
export type HalfInning = "top" | "bottom";

export interface Team {
  id: string;
  name: string;
  abbreviation: string;
}

export interface Player {
  id: string;
  name: string;
  jerseyNumber?: string;
}

export interface Score {
  away: number;
  home: number;
}

export interface GameSummary {
  id: string;
  date: string;
  startsAt: string;
  state: GameState;
  stateLabel: string;
  awayTeam: Team;
  homeTeam: Team;
  venue: string;
}

export interface Count {
  balls: number;
  strikes: number;
  outs: number;
}

export interface BaseState {
  first: Player | null;
  second: Player | null;
  third: Player | null;
}

export interface GameSituation {
  inning: number;
  half: HalfInning;
  count: Count;
  bases: BaseState;
  batter: Player | null;
  pitcher: Player | null;
}

export const GAME_EVENT_TYPES = [
  "game-start",
  "pitch",
  "out",
  "hit",
  "run",
  "inning-end",
  "delay",
  "game-end",
] as const;

export type GameEventType = (typeof GAME_EVENT_TYPES)[number];

export interface EventParticipants {
  batter?: Player;
  pitcher?: Player;
  runners?: readonly Player[];
}

export interface GameEvent {
  id: string;
  gameId: string;
  sequence: number;
  occurredAt: string;
  type: GameEventType;
  description: string;
  inning: number | null;
  half: HalfInning | null;
  scoreAfter: Score;
  participants: EventParticipants;
}

export interface LiveGameState {
  game: GameSummary;
  score: Score;
  situation: GameSituation | null;
  lastEvent: GameEvent | null;
  updatedAt: string;
}
