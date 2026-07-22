import type { ReplayFixture } from "../provider";
import { teams } from "./shared";

const summary = {
  id: "cw-mlb-20260722-lad-sf",
  date: "2026-07-22",
  startsAt: "2026-07-23T02:45:00.000Z",
  state: "scheduled",
  stateLabel: "Starts 10:45 PM EDT",
  awayTeam: teams.dodgers,
  homeTeam: teams.giants,
  venue: "Oracle Park",
} as const;

export const scheduledFixture = {
  summary,
  frames: [
    {
      atSeconds: 0,
      state: {
        game: summary,
        score: { away: 0, home: 0 },
        situation: null,
        lastEvent: null,
        updatedAt: "2026-07-22T19:00:00.000Z",
      },
    },
  ],
  events: [],
} satisfies ReplayFixture;
