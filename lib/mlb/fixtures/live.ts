import type { ReplayFixture } from "../provider";
import { emptyBases, players, teams } from "./shared";

const gameId = "cw-mlb-20260722-bos-nyy";
const summary = {
  id: gameId,
  date: "2026-07-22",
  startsAt: "2026-07-22T23:05:00.000Z",
  state: "live",
  stateLabel: "Top 8th",
  awayTeam: teams.redSox,
  homeTeam: teams.yankees,
  venue: "Yankee Stadium",
} as const;

const events = [
  {
    id: `${gameId}-event-1`,
    gameId,
    sequence: 1,
    occurredAt: "2026-07-22T23:06:00.000Z",
    type: "game-start",
    description: "First pitch at Yankee Stadium.",
    inning: 1,
    half: "top",
    scoreAfter: { away: 0, home: 0 },
    participants: { pitcher: players.newYorkPitcher },
  },
  {
    id: `${gameId}-event-58`,
    gameId,
    sequence: 58,
    occurredAt: "2026-07-23T01:54:15.000Z",
    type: "hit",
    description: "Alex Mercer doubles to left; Luis Ortega scores.",
    inning: 8,
    half: "top",
    scoreAfter: { away: 6, home: 6 },
    participants: {
      batter: players.bostonBatter,
      pitcher: players.newYorkPitcher,
      runners: [players.bostonRunnerOne, players.bostonRunnerTwo],
    },
  },
  {
    id: `${gameId}-event-59`,
    gameId,
    sequence: 59,
    occurredAt: "2026-07-23T01:54:30.000Z",
    type: "out",
    description: "Caleb Price is retired at the plate.",
    inning: 8,
    half: "top",
    scoreAfter: { away: 6, home: 6 },
    participants: {
      batter: players.bostonBatter,
      pitcher: players.newYorkPitcher,
      runners: [players.bostonRunnerTwo],
    },
  },
  {
    id: `${gameId}-event-60`,
    gameId,
    sequence: 60,
    occurredAt: "2026-07-23T01:54:45.000Z",
    type: "inning-end",
    description: "Boston leaves one runner on base. Middle of the eighth.",
    inning: 8,
    half: "top",
    scoreAfter: { away: 6, home: 6 },
    participants: {},
  },
] as const;

export const liveFixture = {
  summary,
  frames: [
    {
      atSeconds: 0,
      state: {
        game: summary,
        score: { away: 5, home: 6 },
        situation: {
          inning: 8,
          half: "top",
          count: { balls: 2, strikes: 1, outs: 1 },
          bases: {
            first: players.bostonRunnerOne,
            second: players.bostonRunnerTwo,
            third: null,
          },
          batter: players.bostonBatter,
          pitcher: players.newYorkPitcher,
        },
        lastEvent: events[0],
        updatedAt: "2026-07-23T01:54:00.000Z",
      },
    },
    {
      atSeconds: 15,
      state: {
        game: summary,
        score: { away: 6, home: 6 },
        situation: {
          inning: 8,
          half: "top",
          count: { balls: 0, strikes: 0, outs: 1 },
          bases: {
            first: null,
            second: players.bostonBatter,
            third: players.bostonRunnerTwo,
          },
          batter: players.bostonNextBatter,
          pitcher: players.newYorkPitcher,
        },
        lastEvent: events[1],
        updatedAt: "2026-07-23T01:54:15.000Z",
      },
    },
    {
      atSeconds: 30,
      state: {
        game: summary,
        score: { away: 6, home: 6 },
        situation: {
          inning: 8,
          half: "top",
          count: { balls: 0, strikes: 0, outs: 2 },
          bases: {
            first: null,
            second: players.bostonBatter,
            third: null,
          },
          batter: players.bostonNextBatter,
          pitcher: players.newYorkPitcher,
        },
        lastEvent: events[2],
        updatedAt: "2026-07-23T01:54:30.000Z",
      },
    },
    {
      atSeconds: 45,
      state: {
        game: { ...summary, stateLabel: "Bottom 8th" },
        score: { away: 6, home: 6 },
        situation: {
          inning: 8,
          half: "bottom",
          count: { balls: 0, strikes: 0, outs: 0 },
          bases: emptyBases,
          batter: players.newYorkBatter,
          pitcher: players.bostonPitcher,
        },
        lastEvent: events[3],
        updatedAt: "2026-07-23T01:54:45.000Z",
      },
    },
  ],
  events: [...events],
} satisfies ReplayFixture;
