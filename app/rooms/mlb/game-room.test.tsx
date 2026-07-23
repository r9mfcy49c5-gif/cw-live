/** @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { finalFixture } from "@/lib/mlb/fixtures/final";
import { delayedFixture } from "@/lib/mlb/fixtures/delayed";
import { liveFixture } from "@/lib/mlb/fixtures/live";
import { scheduledFixture } from "@/lib/mlb/fixtures/scheduled";
import type { GameEvent, LiveGameState } from "@/lib/mlb/types";
import { MlbGameRoom } from "./game-room";

const gameId = liveFixture.summary.id;
const initialState = structuredClone(liveFixture.frames[0].state) as LiveGameState;
const secondFrame = structuredClone(liveFixture.frames[1].state) as LiveGameState;
const initialEvents = structuredClone(
  liveFixture.events.filter((event) => event.sequence <= 1),
) as GameEvent[];
const tyingRun = structuredClone(
  liveFixture.events.filter((event) => event.sequence === 58),
) as GameEvent[];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MlbGameRoom", () => {
  it("renders the normalized score, matchup, bases, and shareable room identity", () => {
    render(
      <MlbGameRoom
        gameId={gameId}
        providerName="replay"
        initialState={initialState}
        initialEvents={initialEvents}
        autoRefresh={false}
      />,
    );

    expect(screen.getByText("BOS at NYY")).toBeDefined();
    expect(screen.getByText("Boston Red Sox")).toBeDefined();
    expect(screen.getByText("New York Yankees")).toBeDefined();
    expect(screen.getByText("Alex Mercer")).toBeDefined();
    expect(screen.getAllByText("LIVE").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("img", {
        name: "First: Luis Ortega, Second: Caleb Price",
      }),
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Share room" })).toBeDefined();
  });

  it("renders persistent room identity, membership, and host controls", () => {
    render(
      <MlbGameRoom
        gameId={gameId}
        providerName="replay"
        initialState={initialState}
        initialEvents={initialEvents}
        autoRefresh={false}
        experience={{
          roomName: "Friday Night Baseball",
          memberNames: ["Corby", "Uncle Mike"],
          settingsPath: "/experiences/room-1/settings",
        }}
      />,
    );

    expect(screen.getByText("Friday Night Baseball")).toBeDefined();
    expect(screen.getByText("2 members")).toBeDefined();
    expect(screen.getByText("Corby · Uncle Mike")).toBeDefined();
    expect(screen.getByRole("link", { name: "Manage room" }).getAttribute("href")).toBe(
      "/experiences/room-1/settings",
    );
  });

  it("loads the next replay frame and event, then restarts cleanly", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const data = String(input).includes("/events") ? tyingRun : secondFrame;
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MlbGameRoom
        gameId={gameId}
        providerName="replay"
        initialState={initialState}
        initialEvents={initialEvents}
        replayTickMs={100}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(
      screen.getAllByText("Alex Mercer doubles to left; Luis Ortega scores."),
    ).toHaveLength(2);
    expect(screen.getByText("2 plays")).toBeDefined();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("15");
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/mlb/games/${gameId}?at=15`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/mlb/games/${gameId}/events?after=1&at=15`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(screen.getByText("1 play")).toBeDefined();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getAllByText("First pitch at Yankee Stadium.")).toHaveLength(2);
  });

  it("makes scheduled and final rooms understandable without a live situation", () => {
    const scheduledRoom = render(
      <MlbGameRoom
        gameId={scheduledFixture.summary.id}
        providerName="replay"
        initialState={structuredClone(scheduledFixture.frames[0].state)}
        initialEvents={[]}
      />,
    );

    expect(screen.getAllByText("SCHEDULED")).toHaveLength(2);
    expect(screen.getByText(/First pitch is scheduled/)).toBeDefined();
    expect(screen.getByText("Plays will appear here as the game unfolds.")).toBeDefined();
    expect(screen.queryByRole("progressbar")).toBeNull();

    scheduledRoom.unmount();
    render(
      <MlbGameRoom
        gameId={finalFixture.summary.id}
        providerName="replay"
        initialState={structuredClone(finalFixture.frames[0].state)}
        initialEvents={structuredClone(finalFixture.events) as GameEvent[]}
      />,
    );

    expect(screen.getAllByText("FINAL")).toHaveLength(2);
    expect(screen.getByText(/That’s the ballgame/)).toBeDefined();
    expect(screen.getAllByText("Houston wins 4–3.")).toHaveLength(2);
  });

  it("marks stale snapshots and preserves the last confirmed situation", () => {
    const staleState = structuredClone(initialState);
    staleState.game.state = "stale";
    staleState.game.stateLabel = "Feed delayed · Top 8th";

    render(
      <MlbGameRoom
        gameId={gameId}
        providerName="sportsdataio"
        initialState={staleState}
        initialEvents={initialEvents}
        autoRefresh={false}
      />,
    );

    expect(screen.getAllByText("FEED DELAYED")).toHaveLength(2);
    expect(screen.getByText(/last confirmed update/)).toBeDefined();
    expect(screen.getByText("Alex Mercer")).toBeDefined();
  });

  it("explains a delayed game while preserving the on-field situation", () => {
    render(
      <MlbGameRoom
        gameId={delayedFixture.summary.id}
        providerName="replay"
        initialState={structuredClone(delayedFixture.frames[0].state)}
        initialEvents={structuredClone(delayedFixture.events) as GameEvent[]}
      />,
    );

    expect(screen.getAllByText("DELAYED")).toHaveLength(2);
    expect(screen.getByText(/room will keep checking/)).toBeDefined();
    expect(screen.getByText("Noah Brooks")).toBeDefined();
    expect(screen.getAllByText("Play paused because of rain.")).toHaveLength(2);
  });

  it("keeps the last confirmed state visible when a live refresh fails", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ error: { message: "Provider is temporarily unavailable." } }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    render(
      <MlbGameRoom
        gameId={gameId}
        providerName="sportsdataio"
        initialState={initialState}
        initialEvents={initialEvents}
        livePollMs={100}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(screen.getByRole("alert")).toBeDefined();
    expect(screen.getByText("Provider is temporarily unavailable. The last confirmed game state is still on screen.")).toBeDefined();
    expect(screen.getByText("Boston Red Sox")).toBeDefined();
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });
});
