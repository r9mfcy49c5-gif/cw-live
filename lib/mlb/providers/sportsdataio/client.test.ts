import { describe, expect, it, vi } from "vitest";
import { sportsDataIoLiveGameFixture } from "./fixtures/live-game";
import { SportsDataIoApiError, SportsDataIoClient } from "./client";

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SportsDataIoClient", () => {
  it("keeps the key out of the URL and sends it in the subscription header", async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return response([sportsDataIoLiveGameFixture]);
    }) as typeof fetch;
    const client = new SportsDataIoClient({
      apiKey: "server-secret-key",
      fetcher,
    });

    await client.getGamesByDate("2026-07-22");

    expect(requests[0].url).toBe(
      "https://api.sportsdata.io/v3/mlb/scores/json/GamesByDate/2026-07-22",
    );
    expect(requests[0].url).not.toContain("server-secret-key");
    expect(requests[0].init?.headers).toMatchObject({
      "Ocp-Apim-Subscription-Key": "server-secret-key",
    });
  });

  it("retries transient failures and returns the recovered response", async () => {
    let calls = 0;
    const fetcher = (async () => {
      calls += 1;
      return calls === 1
        ? response({ message: "unavailable" }, 500)
        : response([sportsDataIoLiveGameFixture]);
    }) as typeof fetch;
    const sleep = vi.fn(async () => undefined);
    const client = new SportsDataIoClient({
      apiKey: "test-key",
      fetcher,
      sleep,
    });

    const result = await client.getGamesByDate("2026-07-22");

    expect(result.data).toHaveLength(1);
    expect(result.stale).toBe(false);
    expect(calls).toBe(2);
    expect(sleep).toHaveBeenCalledWith(200);
  });

  it("does not retry authentication failures", async () => {
    const fetcher = vi.fn(async () => response({ message: "unauthorized" }, 401));
    const client = new SportsDataIoClient({
      apiKey: "bad-key",
      fetcher: fetcher as typeof fetch,
      sleep: async () => undefined,
    });

    await expect(client.getGamesByDate("2026-07-22")).rejects.toMatchObject({
      status: 401,
      retryable: false,
    } satisfies Partial<SportsDataIoApiError>);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("serves a recent cached snapshot as stale when the feed fails", async () => {
    let now = 1_000;
    let calls = 0;
    const fetcher = (async () => {
      calls += 1;
      return calls === 1
        ? response([sportsDataIoLiveGameFixture])
        : response({ message: "unavailable" }, 503);
    }) as typeof fetch;
    const client = new SportsDataIoClient({
      apiKey: "test-key",
      fetcher,
      now: () => now,
      maxAttempts: 1,
      freshTtlMs: 10,
      staleTtlMs: 100,
    });

    const fresh = await client.getGamesByDate("2026-07-22");
    now = 1_020;
    const stale = await client.getGamesByDate("2026-07-22");

    expect(fresh.stale).toBe(false);
    expect(stale).toMatchObject({ stale: true, receivedAt: fresh.receivedAt });
    expect(stale.data).toEqual(fresh.data);
    expect(calls).toBe(2);
  });

  it("reuses a fresh cached response without another request", async () => {
    const fetcher = vi.fn(async () => response([sportsDataIoLiveGameFixture]));
    const client = new SportsDataIoClient({
      apiKey: "test-key",
      fetcher: fetcher as typeof fetch,
      now: () => 1_000,
    });

    await client.getGamesByDate("2026-07-22");
    await client.getGamesByDate("2026-07-22");

    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
