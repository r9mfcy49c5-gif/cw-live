import { describe, expect, it } from "vitest";
import {
  sportsDataIoLiveGameFixture,
  sportsDataIoLivePlayByPlayFixture,
} from "./fixtures/live-game";
import {
  normalizeSportsDataIoEvents,
  normalizeSportsDataIoGame,
  normalizeSportsDataIoSummary,
  parseSportsDataIoGameId,
  sportsDataIoGameId,
} from "./normalizer";

const receivedAt = "2026-07-23T01:42:16.000Z";

describe("SportsDataIO normalizer", () => {
  it("maps vendor games into the shared summary contract", () => {
    const summary = normalizeSportsDataIoSummary(
      sportsDataIoLiveGameFixture,
      { receivedAt },
    );

    expect(summary).toEqual({
      id: "mlb-game:9001",
      date: "2026-07-22",
      startsAt: "2026-07-22T23:05:00.000Z",
      state: "live",
      stateLabel: "Top 8th",
      awayTeam: {
        id: "mlb-team:bos",
        name: "Boston Red Sox",
        abbreviation: "BOS",
      },
      homeTeam: {
        id: "mlb-team:nyy",
        name: "New York Yankees",
        abbreviation: "NYY",
      },
      venue: "MLB venue 2",
    });
    expect(JSON.stringify(summary)).not.toContain("GameID");
  });

  it("normalizes score, count, bases, matchup, and events", () => {
    const state = normalizeSportsDataIoGame(
      sportsDataIoLivePlayByPlayFixture,
      { receivedAt },
    );
    const events = normalizeSportsDataIoEvents(
      sportsDataIoLivePlayByPlayFixture,
      receivedAt,
    );

    expect(state.score).toEqual({ away: 6, home: 6 });
    expect(state.situation).toMatchObject({
      inning: 8,
      half: "top",
      count: { balls: 2, strikes: 1, outs: 1 },
      batter: { id: "mlb-player:55001", name: "Mason Reed" },
      pitcher: { id: "mlb-player:44001", name: "Luis Rivera" },
    });
    expect(state.situation?.bases.first).toMatchObject({
      id: "mlb-player:55001",
    });
    expect(state.situation?.bases.second).toBeNull();
    expect(events.map((event) => event.sequence)).toEqual([1, 58]);
    expect(events.at(-1)).toMatchObject({
      id: "mlb-event:70058",
      type: "run",
      scoreAfter: { away: 6, home: 6 },
    });
  });

  it("marks live snapshots stale without losing their status context", () => {
    const state = normalizeSportsDataIoGame(
      sportsDataIoLivePlayByPlayFixture,
      { receivedAt, stale: true },
    );

    expect(state.game.state).toBe("stale");
    expect(state.game.stateLabel).toBe("Feed delayed · Top 8th");
  });

  it("round-trips only valid namespaced provider game ids", () => {
    expect(sportsDataIoGameId(9001)).toBe("mlb-game:9001");
    expect(parseSportsDataIoGameId("mlb-game:9001")).toBe(9001);
    expect(parseSportsDataIoGameId("9001")).toBeNull();
    expect(parseSportsDataIoGameId("mlb-game:nope")).toBeNull();
  });
});
