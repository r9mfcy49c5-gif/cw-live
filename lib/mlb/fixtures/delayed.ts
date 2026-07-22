import type { ReplayFixture } from "../provider";
import { emptyBases, players, teams } from "./shared";

const gameId = "cw-mlb-20260722-chc-stl";
const summary = {
  id: gameId,
  date: "2026-07-22",
  startsAt: "2026-07-22T18:15:00.000Z",
  state: "delayed",
  stateLabel: "Rain delay — Top 4th",
  awayTeam: teams.cubs,
  homeTeam: teams.cardinals,
  venue: "Busch Stadium",
} as const;

const delayEvent = {
  id: `${gameId}-event-14`,
  gameId,
  sequence: 14,
  occurredAt: "2026-07-22T19:42:00.000Z",
  type: "delay",
  description: "Play paused because of rain.",
  inning: 4,
  half: "top",
  scoreAfter: { away: 2, home: 1 },
  participants: {},
} as const;

export const delayedFixture = {
  summary,
  frames: [
    {
      atSeconds: 0,
      state: {
        game: summary,
        score: { away: 2, home: 1 },
        situation: {
          inning: 4,
          half: "top",
          count: { balls: 0, strikes: 0, outs: 1 },
          bases: emptyBases,
          batter: players.chicagoBatter,
          pitcher: players.stLouisPitcher,
        },
        lastEvent: delayEvent,
        updatedAt: "2026-07-22T19:42:00.000Z",
      },
    },
  ],
  events: [delayEvent],
} satisfies ReplayFixture;
