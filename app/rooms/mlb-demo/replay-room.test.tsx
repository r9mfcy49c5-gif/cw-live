/** @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { liveFixture } from "@/lib/mlb/fixtures/live";
import type { GameEvent, LiveGameState } from "@/lib/mlb/types";
import { MlbReplayRoom } from "./replay-room";

const gameId = liveFixture.summary.id;
const initialState = structuredClone(
  liveFixture.frames[0].state,
) as LiveGameState;
const secondFrame = structuredClone(
  liveFixture.frames[1].state,
) as LiveGameState;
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

describe("MlbReplayRoom", () => {
  it("renders the normalized score, matchup, bases, and replay controls", () => {
    render(
      <MlbReplayRoom
        gameId={gameId}
        initialState={initialState}
        initialEvents={initialEvents}
        autoPlay={false}
      />,
    );

    expect(screen.getByText("Boston Red Sox")).toBeDefined();
    expect(screen.getByText("New York Yankees")).toBeDefined();
    expect(screen.getByText("Alex Mercer")).toBeDefined();
    expect(
      screen.getByRole("img", {
        name: "First: Luis Ortega, Second: Caleb Price",
      }),
    ).toBeDefined();

    const playButton = screen.getByRole("button", { name: "Play replay" });
    fireEvent.click(playButton);
    expect(screen.getByRole("button", { name: "Pause replay" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Pause replay" }));
    expect(screen.getByRole("button", { name: "Play replay" })).toBeDefined();
  });

  it("loads the next score and event frame, then restarts cleanly", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const data = url.includes("/events") ? tyingRun : secondFrame;
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MlbReplayRoom
        gameId={gameId}
        initialState={initialState}
        initialEvents={initialEvents}
        tickMs={100}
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
    expect(screen.getByText("1 plays")).toBeDefined();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getAllByText("First pitch at Yankee Stadium.")).toHaveLength(2);
  });
});
