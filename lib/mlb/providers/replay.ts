import { replayFixtures } from "../fixtures";
import type {
  GetEventsOptions,
  GetGameOptions,
  ListGamesOptions,
  MlbProvider,
  ReplayFixture,
} from "../provider";
import { GAME_STATES, type GameEvent, type LiveGameState } from "../types";

function copy<T>(value: T): T {
  return structuredClone(value);
}

function assertFiniteNonNegative(value: number, field: string) {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid replay fixture: ${field} must be non-negative.`);
  }
}

export function validateReplayFixture(fixture: ReplayFixture): void {
  if (!fixture.summary.id || !/^\d{4}-\d{2}-\d{2}$/.test(fixture.summary.date)) {
    throw new Error("Invalid replay fixture: game id and date are required.");
  }

  if (!GAME_STATES.includes(fixture.summary.state)) {
    throw new Error(`Invalid replay fixture: unknown state ${fixture.summary.state}.`);
  }

  if (fixture.frames.length === 0) {
    throw new Error(`Invalid replay fixture: ${fixture.summary.id} has no frames.`);
  }

  let previousFrame = -1;
  for (const frame of fixture.frames) {
    if (frame.atSeconds <= previousFrame) {
      throw new Error(
        `Invalid replay fixture: ${fixture.summary.id} frames are not ordered.`,
      );
    }
    previousFrame = frame.atSeconds;
    assertFiniteNonNegative(frame.atSeconds, "frame.atSeconds");
    assertFiniteNonNegative(frame.state.score.away, "score.away");
    assertFiniteNonNegative(frame.state.score.home, "score.home");

    if (frame.state.game.id !== fixture.summary.id) {
      throw new Error(
        `Invalid replay fixture: frame game id does not match ${fixture.summary.id}.`,
      );
    }

    const count = frame.state.situation?.count;
    if (
      count &&
      (count.balls < 0 ||
        count.balls > 3 ||
        count.strikes < 0 ||
        count.strikes > 2 ||
        count.outs < 0 ||
        count.outs > 2)
    ) {
      throw new Error(`Invalid replay fixture: impossible count for ${fixture.summary.id}.`);
    }
  }

  let previousSequence = -1;
  const eventIds = new Set<string>();
  for (const event of fixture.events) {
    if (event.gameId !== fixture.summary.id) {
      throw new Error(
        `Invalid replay fixture: event game id does not match ${fixture.summary.id}.`,
      );
    }
    if (event.sequence <= previousSequence || eventIds.has(event.id)) {
      throw new Error(
        `Invalid replay fixture: duplicate or unordered event in ${fixture.summary.id}.`,
      );
    }
    previousSequence = event.sequence;
    eventIds.add(event.id);
  }
}

export class ReplayMlbProvider implements MlbProvider {
  readonly name = "replay";
  private readonly fixturesById: Map<string, ReplayFixture>;

  constructor(fixtures: readonly ReplayFixture[] = replayFixtures) {
    const ids = new Set<string>();
    for (const fixture of fixtures) {
      validateReplayFixture(fixture);
      if (ids.has(fixture.summary.id)) {
        throw new Error(`Duplicate replay game id: ${fixture.summary.id}.`);
      }
      ids.add(fixture.summary.id);
    }
    this.fixturesById = new Map(
      fixtures.map((fixture) => [fixture.summary.id, fixture]),
    );
  }

  async listGames(options: ListGamesOptions) {
    return [...this.fixturesById.values()]
      .filter((fixture) => fixture.summary.date === options.date)
      .map((fixture) => copy(fixture.summary))
      .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  }

  async getGame(gameId: string, options: GetGameOptions = {}) {
    const fixture = this.fixturesById.get(gameId);
    if (!fixture) return null;

    const cursor = Math.max(0, options.atSeconds ?? Number.POSITIVE_INFINITY);
    let selected = fixture.frames[0];
    for (const frame of fixture.frames) {
      if (frame.atSeconds > cursor) break;
      selected = frame;
    }
    return copy(selected.state) satisfies LiveGameState;
  }

  async getEvents(
    gameId: string,
    options: GetEventsOptions = {},
  ): Promise<GameEvent[]> {
    const fixture = this.fixturesById.get(gameId);
    if (!fixture) return [];

    const afterSequence = options.afterSequence ?? 0;
    const cursor = Math.max(0, options.atSeconds ?? Number.POSITIVE_INFINITY);
    let visibleThroughSequence = 0;
    for (const frame of fixture.frames) {
      if (frame.atSeconds > cursor) break;
      visibleThroughSequence = Math.max(
        visibleThroughSequence,
        frame.state.lastEvent?.sequence ?? 0,
      );
    }

    return copy(
      fixture.events.filter(
        (event) =>
          event.sequence > afterSequence &&
          event.sequence <= visibleThroughSequence,
      ),
    );
  }
}
