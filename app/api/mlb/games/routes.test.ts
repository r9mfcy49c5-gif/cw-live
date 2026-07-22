import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as listGames } from "./route";
import { GET as getGame } from "./[gameId]/route";
import { GET as getEvents } from "./[gameId]/events/route";

const liveGameId = "cw-mlb-20260722-bos-nyy";

describe("MLB route handlers", () => {
  it("lists games for a valid date", async () => {
    const response = await listGames(
      new NextRequest("http://cw.local/api/mlb/games?date=2026-07-22"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(4);
    expect(body.meta).toMatchObject({ provider: "replay", date: "2026-07-22" });
  });

  it("rejects malformed dates", async () => {
    const response = await listGames(
      new NextRequest("http://cw.local/api/mlb/games?date=07-22-2026"),
    );

    expect(response.status).toBe(400);
  });

  it("returns a replay frame and incremental events", async () => {
    const gameResponse = await getGame(
      new NextRequest(`http://cw.local/api/mlb/games/${liveGameId}?at=15`),
      { params: Promise.resolve({ gameId: liveGameId }) },
    );
    const gameBody = await gameResponse.json();
    const eventResponse = await getEvents(
      new NextRequest(
        `http://cw.local/api/mlb/games/${liveGameId}/events?after=58&at=45`,
      ),
      { params: Promise.resolve({ gameId: liveGameId }) },
    );
    const eventBody = await eventResponse.json();

    expect(gameBody.data.score).toEqual({ away: 6, home: 6 });
    expect(eventBody.data.map((event: { sequence: number }) => event.sequence)).toEqual([
      59, 60,
    ]);
  });

  it("returns 404 for an unknown game", async () => {
    const response = await getGame(
      new NextRequest("http://cw.local/api/mlb/games/missing-game"),
      { params: Promise.resolve({ gameId: "missing-game" }) },
    );

    expect(response.status).toBe(404);
  });
});
