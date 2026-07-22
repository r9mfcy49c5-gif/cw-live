import { describe, expect, it } from "vitest";
import {
  sportsDataIoLiveGameFixture,
  sportsDataIoLivePlayByPlayFixture,
} from "./fixtures/live-game";
import { SportsDataIoClient } from "./client";
import { SportsDataIoMlbProvider } from "./sportsdataio";

function providerWithFixture() {
  const fetcher = (async (input: string | URL | Request) => {
    const body = String(input).includes("GamesByDate")
      ? [sportsDataIoLiveGameFixture]
      : sportsDataIoLivePlayByPlayFixture;
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  return new SportsDataIoMlbProvider(
    new SportsDataIoClient({ apiKey: "test-key", fetcher }),
  );
}

describe("SportsDataIoMlbProvider", () => {
  it("implements list, game, and incremental event reads", async () => {
    const provider = providerWithFixture();
    const games = await provider.listGames({ date: "2026-07-22" });
    const state = await provider.getGame("mlb-game:9001");
    const events = await provider.getEvents("mlb-game:9001", {
      afterSequence: 1,
    });

    expect(provider.name).toBe("sportsdataio");
    expect(games).toMatchObject([
      { id: "mlb-game:9001", state: "live", date: "2026-07-22" },
    ]);
    expect(state).toMatchObject({
      game: { id: "mlb-game:9001" },
      score: { away: 6, home: 6 },
    });
    expect(events.map((event) => event.sequence)).toEqual([58]);
  });

  it("does not send malformed or foreign ids upstream", async () => {
    const provider = providerWithFixture();

    await expect(provider.getGame("cw-replay-game")).resolves.toBeNull();
    await expect(provider.getEvents("mlb-game:nope")).resolves.toEqual([]);
  });
});
