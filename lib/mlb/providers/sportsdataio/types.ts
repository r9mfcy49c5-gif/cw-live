export interface SportsDataIoGame {
  GameID: number;
  Status: string | null;
  Day: string | null;
  DateTime: string | null;
  DateTimeUTC: string | null;
  AwayTeam: string;
  HomeTeam: string;
  AwayTeamID: number;
  HomeTeamID: number;
  StadiumID: number | null;
  Inning: number | null;
  InningHalf: string | null;
  InningDescription: string | null;
  AwayTeamRuns: number | null;
  HomeTeamRuns: number | null;
  Outs: number | null;
  Balls: number | null;
  Strikes: number | null;
  CurrentPitcherID: number | null;
  CurrentPitcher: string | null;
  CurrentHitterID: number | null;
  CurrentHitter: string | null;
  RunnerOnFirst: boolean | null;
  RunnerOnSecond: boolean | null;
  RunnerOnThird: boolean | null;
  LastPlay: string | null;
  Updated: string | null;
  IsClosed: boolean;
}

export interface SportsDataIoPlay {
  PlayID: number;
  PlayNumber: number | null;
  InningNumber: number | null;
  InningHalf: string | null;
  AwayTeamRuns: number | null;
  HomeTeamRuns: number | null;
  HitterID: number | null;
  PitcherID: number | null;
  HitterName: string | null;
  PitcherName: string | null;
  Outs: number | null;
  Balls: number | null;
  Strikes: number | null;
  Result: string | null;
  NumberOfOutsOnPlay: number | null;
  RunsBattedIn: number | null;
  Hit: boolean | null;
  Out: boolean | null;
  Updated: string | null;
  Description: string | null;
  Runner1ID: number | null;
  Runner2ID: number | null;
  Runner3ID: number | null;
}

export interface SportsDataIoPlayByPlay {
  Game: SportsDataIoGame;
  Plays: SportsDataIoPlay[] | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export class SportsDataIoSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SportsDataIoSchemaError";
  }
}

export function parseSportsDataIoGame(value: unknown): SportsDataIoGame {
  if (
    !isRecord(value) ||
    typeof value.GameID !== "number" ||
    typeof value.AwayTeam !== "string" ||
    typeof value.HomeTeam !== "string" ||
    typeof value.AwayTeamID !== "number" ||
    typeof value.HomeTeamID !== "number"
  ) {
    throw new SportsDataIoSchemaError(
      "SportsDataIO returned an invalid MLB game payload.",
    );
  }
  return value as unknown as SportsDataIoGame;
}

export function parseSportsDataIoGames(value: unknown): SportsDataIoGame[] {
  if (!Array.isArray(value)) {
    throw new SportsDataIoSchemaError(
      "SportsDataIO returned an invalid MLB games collection.",
    );
  }
  return value.map(parseSportsDataIoGame);
}

export function parseSportsDataIoPlayByPlay(
  value: unknown,
): SportsDataIoPlayByPlay {
  if (!isRecord(value) || !("Game" in value)) {
    throw new SportsDataIoSchemaError(
      "SportsDataIO returned an invalid play-by-play payload.",
    );
  }
  const game = parseSportsDataIoGame(value.Game);
  const plays = value.Plays;
  if (plays !== null && plays !== undefined && !Array.isArray(plays)) {
    throw new SportsDataIoSchemaError(
      "SportsDataIO returned an invalid play collection.",
    );
  }

  for (const play of plays ?? []) {
    if (!isRecord(play) || typeof play.PlayID !== "number") {
      throw new SportsDataIoSchemaError(
        "SportsDataIO returned an invalid MLB play payload.",
      );
    }
  }

  return {
    Game: game,
    Plays: (plays ?? []) as SportsDataIoPlay[],
  };
}
