import type {
  GetEventsOptions,
  ListGamesOptions,
  MlbProvider,
} from "../../provider";
import type { GameEvent } from "../../types";
import {
  SportsDataIoApiError,
  SportsDataIoClient,
  type SportsDataIoClientOptions,
} from "./client";
import {
  normalizeSportsDataIoEvents,
  normalizeSportsDataIoGame,
  normalizeSportsDataIoSummary,
  parseSportsDataIoGameId,
} from "./normalizer";

export class SportsDataIoMlbProvider implements MlbProvider {
  readonly name = "sportsdataio";
  private readonly client: SportsDataIoClient;

  constructor(clientOrOptions: SportsDataIoClient | SportsDataIoClientOptions) {
    this.client =
      clientOrOptions instanceof SportsDataIoClient
        ? clientOrOptions
        : new SportsDataIoClient(clientOrOptions);
  }

  async listGames(options: ListGamesOptions) {
    const result = await this.client.getGamesByDate(options.date);
    return result.data
      .map((game) =>
        normalizeSportsDataIoSummary(game, {
          stale: result.stale,
          receivedAt: result.receivedAt,
        }),
      )
      .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  }

  async getGame(gameId: string) {
    const providerGameId = parseSportsDataIoGameId(gameId);
    if (providerGameId === null) return null;

    try {
      const result = await this.client.getPlayByPlay(providerGameId);
      return normalizeSportsDataIoGame(result.data, result);
    } catch (error) {
      if (error instanceof SportsDataIoApiError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  async getEvents(
    gameId: string,
    options: GetEventsOptions = {},
  ): Promise<GameEvent[]> {
    const providerGameId = parseSportsDataIoGameId(gameId);
    if (providerGameId === null) return [];

    try {
      const result = await this.client.getPlayByPlay(providerGameId);
      const afterSequence = options.afterSequence ?? 0;
      return normalizeSportsDataIoEvents(result.data, result.receivedAt).filter(
        (event) => event.sequence > afterSequence,
      );
    } catch (error) {
      if (error instanceof SportsDataIoApiError && error.status === 404) {
        return [];
      }
      throw error;
    }
  }
}
