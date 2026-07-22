import type { ReplayFixture } from "../provider";
import { teams } from "./shared";

const gameId = "cw-mlb-20260722-sea-hou";
const summary = {
  id: gameId,
  date: "2026-07-22",
  startsAt: "2026-07-22T17:10:00.000Z",
  state: "final",
  stateLabel: "Final",
  awayTeam: teams.mariners,
  homeTeam: teams.astros,
  venue: "Daikin Park",
} as const;

const gameEndEvent = {
  id: `${gameId}-event-73`,
  gameId,
  sequence: 73,
  occurredAt: "2026-07-22T20:21:00.000Z",
  type: "game-end",
  description: "Houston wins 4–3.",
  inning: 9,
  half: "top",
  scoreAfter: { away: 3, home: 4 },
  participants: {},
} as const;

export const finalFixture = {
  summary,
  frames: [
    {
      atSeconds: 0,
      state: {
        game: summary,
        score: { away: 3, home: 4 },
        situation: null,
        lastEvent: gameEndEvent,
        updatedAt: "2026-07-22T20:21:00.000Z",
      },
    },
  ],
  events: [gameEndEvent],
} satisfies ReplayFixture;
