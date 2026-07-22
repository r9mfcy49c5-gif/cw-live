import type {
  GameEvent,
  GameEventType,
  GameState,
  GameSummary,
  HalfInning,
  LiveGameState,
  Player,
  Team,
} from "../../types";
import type {
  SportsDataIoGame,
  SportsDataIoPlay,
  SportsDataIoPlayByPlay,
} from "./types";

const GAME_ID_PREFIX = "mlb-game:";

const TEAM_NAMES: Record<string, string> = {
  ARI: "Arizona Diamondbacks",
  ATL: "Atlanta Braves",
  ATH: "Athletics",
  BAL: "Baltimore Orioles",
  BOS: "Boston Red Sox",
  CHC: "Chicago Cubs",
  CHW: "Chicago White Sox",
  CIN: "Cincinnati Reds",
  CLE: "Cleveland Guardians",
  COL: "Colorado Rockies",
  CWS: "Chicago White Sox",
  DET: "Detroit Tigers",
  HOU: "Houston Astros",
  KC: "Kansas City Royals",
  LAA: "Los Angeles Angels",
  LAD: "Los Angeles Dodgers",
  MIA: "Miami Marlins",
  MIL: "Milwaukee Brewers",
  MIN: "Minnesota Twins",
  NYM: "New York Mets",
  NYY: "New York Yankees",
  OAK: "Athletics",
  PHI: "Philadelphia Phillies",
  PIT: "Pittsburgh Pirates",
  SD: "San Diego Padres",
  SEA: "Seattle Mariners",
  SF: "San Francisco Giants",
  STL: "St. Louis Cardinals",
  TB: "Tampa Bay Rays",
  TEX: "Texas Rangers",
  TOR: "Toronto Blue Jays",
  WSH: "Washington Nationals",
};

function numberOrZero(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

function boundedCount(
  value: number | null | undefined,
  maximum: number,
) {
  return Math.min(numberOrZero(value), maximum);
}

function team(abbreviation: string): Team {
  const key = abbreviation.toUpperCase();
  return {
    id: `mlb-team:${key.toLowerCase()}`,
    name: TEAM_NAMES[key] ?? key,
    abbreviation: key,
  };
}

function player(
  id: number | null | undefined,
  name: string | null | undefined,
  fallback: string,
): Player | null {
  if (id === null || id === undefined) return null;
  return {
    id: `mlb-player:${id}`,
    name: name?.trim() || fallback,
  };
}

function runner(
  occupied: boolean | null | undefined,
  id: number | null | undefined,
  baseName: string,
) {
  if (!occupied) return null;
  return player(id, null, `Runner on ${baseName}`) ?? {
    id: `mlb-runner:${baseName}`,
    name: `Runner on ${baseName}`,
  };
}

function inningHalf(value: string | null | undefined): HalfInning | null {
  if (value === "T") return "top";
  if (value === "B") return "bottom";
  return null;
}

function gameState(status: string | null | undefined): GameState {
  switch (status) {
    case "Scheduled":
      return "scheduled";
    case "InProgress":
      return "live";
    case "Final":
      return "final";
    case "Delayed":
      return "delayed";
    case "Suspended":
      return "suspended";
    case "Postponed":
    case "Canceled":
    case "Forfeit":
    case "NotNecessary":
      return "canceled";
    default:
      return "unavailable";
  }
}

function statusLabel(game: SportsDataIoGame, stale: boolean) {
  const base =
    game.InningDescription?.trim() ||
    game.Status?.replace(/([a-z])([A-Z])/g, "$1 $2") ||
    "Status unavailable";
  return stale ? `Feed delayed · ${base}` : base;
}

function toIso(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value)
    ? value
    : `${value}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function gameDate(game: SportsDataIoGame, startsAt: string) {
  const day = game.Day?.slice(0, 10);
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? day
    : startsAt.slice(0, 10);
}

function eventType(play: SportsDataIoPlay, sequence: number): GameEventType {
  if (sequence === 1) return "game-start";
  if (numberOrZero(play.RunsBattedIn) > 0) return "run";
  if (play.Hit) return "hit";
  if (play.Out) return "out";
  if (play.Result?.toLowerCase().includes("inning")) return "inning-end";
  return "pitch";
}

export function sportsDataIoGameId(providerGameId: number) {
  return `${GAME_ID_PREFIX}${providerGameId}`;
}

export function parseSportsDataIoGameId(gameId: string): number | null {
  if (!gameId.startsWith(GAME_ID_PREFIX)) return null;
  const value = Number(gameId.slice(GAME_ID_PREFIX.length));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function normalizeSportsDataIoSummary(
  game: SportsDataIoGame,
  options: { stale?: boolean; receivedAt: string },
): GameSummary {
  const startsAt = toIso(
    game.DateTimeUTC ?? game.DateTime,
    options.receivedAt,
  );
  const state = gameState(game.Status);
  return {
    id: sportsDataIoGameId(game.GameID),
    date: gameDate(game, startsAt),
    startsAt,
    state: options.stale && state === "live" ? "stale" : state,
    stateLabel: statusLabel(game, options.stale ?? false),
    awayTeam: team(game.AwayTeam),
    homeTeam: team(game.HomeTeam),
    venue: game.StadiumID ? `MLB venue ${game.StadiumID}` : "Venue TBD",
  };
}

export function normalizeSportsDataIoEvents(
  payload: SportsDataIoPlayByPlay,
  receivedAt: string,
): GameEvent[] {
  const gameId = sportsDataIoGameId(payload.Game.GameID);
  return (payload.Plays ?? [])
    .map((play, index): GameEvent => {
      const sequence = play.PlayNumber ?? index + 1;
      const batter = player(play.HitterID, play.HitterName, "Current batter");
      const pitcher = player(
        play.PitcherID,
        play.PitcherName,
        "Current pitcher",
      );
      const runners = [
        player(play.Runner1ID, null, "Runner on first"),
        player(play.Runner2ID, null, "Runner on second"),
        player(play.Runner3ID, null, "Runner on third"),
      ].filter((value): value is Player => value !== null);
      return {
        id: `mlb-event:${play.PlayID}`,
        gameId,
        sequence,
        occurredAt: toIso(play.Updated, receivedAt),
        type: eventType(play, sequence),
        description: play.Description?.trim() || play.Result || "MLB play update",
        inning: play.InningNumber,
        half: inningHalf(play.InningHalf),
        scoreAfter: {
          away: numberOrZero(play.AwayTeamRuns),
          home: numberOrZero(play.HomeTeamRuns),
        },
        participants: {
          ...(batter ? { batter } : {}),
          ...(pitcher ? { pitcher } : {}),
          ...(runners.length ? { runners } : {}),
        },
      };
    })
    .sort((left, right) => left.sequence - right.sequence);
}

export function normalizeSportsDataIoGame(
  payload: SportsDataIoPlayByPlay,
  options: { stale?: boolean; receivedAt: string },
): LiveGameState {
  const game = payload.Game;
  const summary = normalizeSportsDataIoSummary(game, options);
  const events = normalizeSportsDataIoEvents(payload, options.receivedAt);
  const lastPlay = payload.Plays?.at(-1);
  const half = inningHalf(game.InningHalf);
  const hasSituation =
    game.Inning !== null &&
    half !== null &&
    ["live", "stale", "delayed", "suspended"].includes(summary.state);

  return {
    game: summary,
    score: {
      away: numberOrZero(game.AwayTeamRuns),
      home: numberOrZero(game.HomeTeamRuns),
    },
    situation: hasSituation
      ? {
          inning: game.Inning!,
          half: half!,
          count: {
            balls: boundedCount(game.Balls, 3),
            strikes: boundedCount(game.Strikes, 2),
            outs: boundedCount(game.Outs, 2),
          },
          bases: {
            first: runner(game.RunnerOnFirst, lastPlay?.Runner1ID, "first"),
            second: runner(game.RunnerOnSecond, lastPlay?.Runner2ID, "second"),
            third: runner(game.RunnerOnThird, lastPlay?.Runner3ID, "third"),
          },
          batter: player(
            game.CurrentHitterID,
            game.CurrentHitter,
            "Current batter",
          ),
          pitcher: player(
            game.CurrentPitcherID,
            game.CurrentPitcher,
            "Current pitcher",
          ),
        }
      : null,
    lastEvent: events.at(-1) ?? null,
    updatedAt: options.receivedAt,
  };
}
