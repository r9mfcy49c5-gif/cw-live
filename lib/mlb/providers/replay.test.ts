import { describe, expect, it } from "vitest";
import { GAME_STATES } from "../types";
import { ReplayMlbProvider } from "./replay";

const liveGameId = "cw-mlb-20260722-bos-nyy";

describe("ReplayMlbProvider", () => {
  it("represents every launch fixture through the shared contract", async () => {
    const provider = new ReplayMlbProvider();
    const games = await provider.listGames({ date: "2026-07-22" });

    expect(games).toHaveLength(4);
    expect(new Set(games.map((game) => game.state))).toEqual(
      new Set(["scheduled", "live", "delayed", "final"]),
    );

    for (const summary of games) {
      expect(GAME_STATES).toContain(summary.state);
      const state = await provider.getGame(summary.id);
      expect(state?.game.id).toBe(summary.id);
      expect(state?.score.away).toBeGreaterThanOrEqual(0);
      expect(state?.score.home).toBeGreaterThanOrEqual(0);
      expect(state).not.toHaveProperty("providerGameId");
    }
  });

  it("selects deterministic live-game frames from the replay cursor", async () => {
    const provider = new ReplayMlbProvider();

    const openingFrame = await provider.getGame(liveGameId, { atSeconds: 0 });
    const tyingRun = await provider.getGame(liveGameId, { atSeconds: 15 });
    const betweenFrames = await provider.getGame(liveGameId, { atSeconds: 44 });
    const inningChange = await provider.getGame(liveGameId, { atSeconds: 45 });

    expect(openingFrame?.score).toEqual({ away: 5, home: 6 });
    expect(tyingRun?.score).toEqual({ away: 6, home: 6 });
    expect(betweenFrames?.situation?.count.outs).toBe(2);
    expect(inningChange?.situation).toMatchObject({ inning: 8, half: "bottom" });
  });

  it("returns only events newer than the caller's sequence cursor", async () => {
    const provider = new ReplayMlbProvider();
    const events = await provider.getEvents(liveGameId, {
      afterSequence: 58,
      atSeconds: 45,
    });

    expect(events.map((event) => event.sequence)).toEqual([59, 60]);
  });

  it("does not expose mutable fixture state to consumers", async () => {
    const provider = new ReplayMlbProvider();
    const firstRead = await provider.getGame(liveGameId, { atSeconds: 0 });
    if (!firstRead) throw new Error("Expected the live replay fixture.");

    firstRead.score.away = 99;
    const secondRead = await provider.getGame(liveGameId, { atSeconds: 0 });

    expect(secondRead?.score.away).toBe(5);
  });

  it("returns empty results for unknown dates and game ids", async () => {
    const provider = new ReplayMlbProvider();

    await expect(provider.listGames({ date: "2026-07-23" })).resolves.toEqual([]);
    await expect(provider.getGame("missing-game")).resolves.toBeNull();
    await expect(provider.getEvents("missing-game")).resolves.toEqual([]);
  });

  it("does not reveal replay events before their frame is visible", async () => {
    const provider = new ReplayMlbProvider();

    await expect(
      provider.getEvents(liveGameId, { afterSequence: 1, atSeconds: 14 }),
    ).resolves.toEqual([]);
    await expect(
      provider.getEvents(liveGameId, { afterSequence: 1, atSeconds: 15 }),
    ).resolves.toMatchObject([{ sequence: 58 }]);
  });
});
