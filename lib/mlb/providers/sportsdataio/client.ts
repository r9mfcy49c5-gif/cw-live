import {
  parseSportsDataIoGames,
  parseSportsDataIoPlayByPlay,
  SportsDataIoSchemaError,
  type SportsDataIoGame,
  type SportsDataIoPlayByPlay,
} from "./types";

const DEFAULT_SCORES_BASE_URL =
  "https://api.sportsdata.io/v3/mlb/scores/json";
const DEFAULT_PLAY_BY_PLAY_BASE_URL =
  "https://api.sportsdata.io/v3/mlb/pbp/json";

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

export interface SportsDataIoFetchResult<T> {
  data: T;
  receivedAt: string;
  stale: boolean;
}

export interface SportsDataIoClientOptions {
  apiKey: string;
  fetcher?: typeof fetch;
  now?: () => number;
  sleep?: (milliseconds: number) => Promise<void>;
  maxAttempts?: number;
  requestTimeoutMs?: number;
  freshTtlMs?: number;
  staleTtlMs?: number;
  scoresBaseUrl?: string;
  playByPlayBaseUrl?: string;
}

export class SportsDataIoApiError extends Error {
  readonly status?: number;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: { status?: number; retryable: boolean; cause?: unknown },
  ) {
    super(message, { cause: options.cause });
    this.name = "SportsDataIoApiError";
    this.status = options.status;
    this.retryable = options.retryable;
  }
}

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function defaultSleep(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

export class SportsDataIoClient {
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;
  private readonly now: () => number;
  private readonly sleep: (milliseconds: number) => Promise<void>;
  private readonly maxAttempts: number;
  private readonly requestTimeoutMs: number;
  private readonly freshTtlMs: number;
  private readonly staleTtlMs: number;
  private readonly scoresBaseUrl: string;
  private readonly playByPlayBaseUrl: string;
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(options: SportsDataIoClientOptions) {
    const apiKey = options.apiKey.trim();
    if (!apiKey) {
      throw new Error("SPORTSDATAIO_API_KEY is required for the SportsDataIO provider.");
    }

    this.apiKey = apiKey;
    this.fetcher = options.fetcher ?? fetch;
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? defaultSleep;
    this.maxAttempts = Math.max(1, options.maxAttempts ?? 3);
    this.requestTimeoutMs = Math.max(1, options.requestTimeoutMs ?? 8_000);
    this.freshTtlMs = Math.max(0, options.freshTtlMs ?? 10_000);
    this.staleTtlMs = Math.max(this.freshTtlMs, options.staleTtlMs ?? 120_000);
    this.scoresBaseUrl = trimTrailingSlash(
      options.scoresBaseUrl ?? DEFAULT_SCORES_BASE_URL,
    );
    this.playByPlayBaseUrl = trimTrailingSlash(
      options.playByPlayBaseUrl ?? DEFAULT_PLAY_BY_PLAY_BASE_URL,
    );
  }

  getGamesByDate(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("SportsDataIO games require a date in YYYY-MM-DD format.");
    }
    return this.request(
      `games:${date}`,
      `${this.scoresBaseUrl}/GamesByDate/${encodeURIComponent(date)}`,
      parseSportsDataIoGames,
    );
  }

  getPlayByPlay(gameId: number) {
    if (!Number.isSafeInteger(gameId) || gameId <= 0) {
      throw new Error("SportsDataIO play-by-play requires a positive game id.");
    }
    return this.request(
      `play-by-play:${gameId}`,
      `${this.playByPlayBaseUrl}/PlayByPlay/${gameId}`,
      parseSportsDataIoPlayByPlay,
    );
  }

  private async request<T>(
    cacheKey: string,
    url: string,
    parse: (value: unknown) => T,
  ): Promise<SportsDataIoFetchResult<T>> {
    const cached = this.cache.get(cacheKey) as CacheEntry<T> | undefined;
    const requestStartedAt = this.now();
    if (cached && requestStartedAt - cached.fetchedAt <= this.freshTtlMs) {
      return this.result(cached, false);
    }

    let lastError: SportsDataIoApiError | undefined;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      try {
        const data = await this.fetchAndParse(url, parse);
        const entry = { data, fetchedAt: this.now() };
        this.cache.set(cacheKey, entry);
        return this.result(entry, false);
      } catch (error) {
        lastError = this.asApiError(error);
        if (!lastError.retryable || attempt === this.maxAttempts) break;
        await this.sleep(200 * 2 ** (attempt - 1));
      }
    }

    if (
      lastError?.retryable &&
      cached &&
      this.now() - cached.fetchedAt <= this.staleTtlMs
    ) {
      return this.result(cached, true);
    }

    throw lastError ?? new SportsDataIoApiError(
      "SportsDataIO is temporarily unavailable.",
      { retryable: true },
    );
  }

  private async fetchAndParse<T>(url: string, parse: (value: unknown) => T) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
    try {
      const response = await this.fetcher(url, {
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Ocp-Apim-Subscription-Key": this.apiKey,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new SportsDataIoApiError(
          `SportsDataIO request failed with status ${response.status}.`,
          {
            status: response.status,
            retryable: response.status === 429 || response.status >= 500,
          },
        );
      }

      return parse(await response.json());
    } finally {
      clearTimeout(timeout);
    }
  }

  private asApiError(error: unknown) {
    if (error instanceof SportsDataIoApiError) return error;
    if (error instanceof SportsDataIoSchemaError) {
      return new SportsDataIoApiError(
        "SportsDataIO returned an unexpected response.",
        { retryable: true, cause: error },
      );
    }
    return new SportsDataIoApiError(
      "SportsDataIO is temporarily unavailable.",
      { retryable: true, cause: error },
    );
  }

  private result<T>(entry: CacheEntry<T>, stale: boolean) {
    return {
      data: entry.data,
      receivedAt: new Date(entry.fetchedAt).toISOString(),
      stale,
    } satisfies SportsDataIoFetchResult<T>;
  }
}

export type SportsDataIoGamesResult = SportsDataIoFetchResult<
  SportsDataIoGame[]
>;
export type SportsDataIoPlayByPlayResult =
  SportsDataIoFetchResult<SportsDataIoPlayByPlay>;
