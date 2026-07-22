import type { GameEvent, GameSummary, LiveGameState } from "./types";

export interface ListGamesOptions {
  date: string;
}

export interface GetGameOptions {
  /** Deterministic replay cursor. Real providers can safely ignore it. */
  atSeconds?: number;
}

export interface GetEventsOptions extends GetGameOptions {
  afterSequence?: number;
}

export interface MlbProvider {
  readonly name: string;
  listGames(options: ListGamesOptions): Promise<GameSummary[]>;
  getGame(
    gameId: string,
    options?: GetGameOptions,
  ): Promise<LiveGameState | null>;
  getEvents(gameId: string, options?: GetEventsOptions): Promise<GameEvent[]>;
}

export interface ReplayFrame {
  atSeconds: number;
  state: LiveGameState;
}

export interface ReplayFixture {
  summary: GameSummary;
  frames: readonly ReplayFrame[];
  events: readonly GameEvent[];
}
