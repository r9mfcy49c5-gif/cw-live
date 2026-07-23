"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  GameEvent,
  GameState,
  LiveGameState,
  Player,
} from "@/lib/mlb/types";
import styles from "./game-room.module.css";

export const REPLAY_STEP_SECONDS = 15;
export const REPLAY_END_SECONDS = 45;
export const REPLAY_TICK_MS = 3_500;
export const LIVE_POLL_MS = 10_000;

interface ApiEnvelope<T> {
  data: T;
  error?: { message?: string };
}

interface GameFrameResult {
  game: LiveGameState;
  events: GameEvent[];
}

export interface MlbGameRoomProps {
  gameId: string;
  providerName: string;
  initialState: LiveGameState;
  initialEvents: GameEvent[];
  autoRefresh?: boolean;
  replayTickMs?: number;
  livePollMs?: number;
  experience?: {
    roomName: string;
    memberNames: string[];
    settingsPath?: string;
  };
}

const statePresentation: Record<
  GameState,
  { badge: string; tone: "live" | "quiet" | "warning" | "stale" }
> = {
  scheduled: { badge: "SCHEDULED", tone: "quiet" },
  warmup: { badge: "WARMUP", tone: "quiet" },
  live: { badge: "LIVE", tone: "live" },
  delayed: { badge: "DELAYED", tone: "warning" },
  suspended: { badge: "SUSPENDED", tone: "warning" },
  final: { badge: "FINAL", tone: "quiet" },
  canceled: { badge: "CANCELED", tone: "quiet" },
  stale: { badge: "FEED DELAYED", tone: "stale" },
  unavailable: { badge: "UNAVAILABLE", tone: "warning" },
};

async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T>> {
  const body = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok) {
    throw new Error(body.error?.message ?? "The game feed is unavailable.");
  }
  return body;
}

export async function loadGameFrame(
  gameId: string,
  afterSequence: number,
  atSeconds?: number,
  signal?: AbortSignal,
): Promise<GameFrameResult> {
  const encodedGameId = encodeURIComponent(gameId);
  const replayQuery = atSeconds === undefined ? "" : `&at=${atSeconds}`;
  const gameResponse = await fetch(
    `/api/mlb/games/${encodedGameId}${
      atSeconds === undefined ? "" : `?at=${atSeconds}`
    }`,
    { signal },
  );
  const gameBody = await readEnvelope<LiveGameState>(gameResponse);
  const eventsResponse = await fetch(
    `/api/mlb/games/${encodedGameId}/events?after=${afterSequence}${replayQuery}`,
    { signal },
  );
  const eventsBody = await readEnvelope<GameEvent[]>(eventsResponse);

  return { game: gameBody.data, events: eventsBody.data };
}

function playerName(player: Player | null) {
  return player?.name ?? "Waiting for lineup";
}

function baseDescription(state: LiveGameState) {
  const bases = state.situation?.bases;
  if (!bases) return "Bases unavailable";
  const occupied = [
    bases.first && `First: ${bases.first.name}`,
    bases.second && `Second: ${bases.second.name}`,
    bases.third && `Third: ${bases.third.name}`,
  ].filter(Boolean);
  return occupied.length ? occupied.join(", ") : "Bases empty";
}

function mergeEvents(current: GameEvent[], incoming: GameEvent[]) {
  const eventsById = new Map(current.map((event) => [event.id, event]));
  for (const event of incoming) eventsById.set(event.id, event);
  return [...eventsById.values()].sort(
    (left, right) => left.sequence - right.sequence,
  );
}

function stateMessage(state: LiveGameState) {
  switch (state.game.state) {
    case "scheduled":
    case "warmup":
      return `First pitch is scheduled for ${new Date(
        state.game.startsAt,
      ).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "UTC",
        timeZoneName: "short",
      })}.`;
    case "delayed":
      return "Play is paused. The room will keep checking for the game to resume.";
    case "suspended":
      return "The game is suspended. The last confirmed situation remains on screen.";
    case "final":
      return "That’s the ballgame. The final score and recent plays are locked in.";
    case "canceled":
      return "This game will not be played. The room will stay available for reference.";
    case "stale":
      return "Showing the last confirmed update while the live feed reconnects.";
    case "unavailable":
      return "The game status is temporarily unavailable. We’ll keep checking the feed.";
    default:
      return null;
  }
}

function updatedTime(isoDate: string) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Update time unavailable";
  return `Updated ${date.toISOString().slice(11, 16)} UTC`;
}

function isTerminalState(state: GameState) {
  return state === "final" || state === "canceled";
}

export function MlbGameRoom({
  gameId,
  providerName,
  initialState,
  initialEvents,
  autoRefresh = true,
  replayTickMs = REPLAY_TICK_MS,
  livePollMs = LIVE_POLL_MS,
  experience,
}: MlbGameRoomProps) {
  const isReplayProvider = providerName === "replay";
  const replayMode = isReplayProvider && initialState.game.state === "live";
  const canRefresh = replayMode || providerName !== "replay";
  const [gameState, setGameState] = useState(initialState);
  const [events, setEvents] = useState(initialEvents);
  const [cursor, setCursor] = useState(0);
  const [refreshCycle, setRefreshCycle] = useState(0);
  const [isPlaying, setIsPlaying] = useState(
    autoRefresh && canRefresh && !isTerminalState(initialState.game.state),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const lastSequence = useRef(initialEvents.at(-1)?.sequence ?? 0);

  const updateFrame = useCallback(
    async (nextCursor?: number, signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const { game, events: incomingEvents } = await loadGameFrame(
          gameId,
          lastSequence.current,
          nextCursor,
          signal,
        );
        setGameState(game);
        setEvents((current) => mergeEvents(current, incomingEvents));
        if (incomingEvents.length) {
          lastSequence.current =
            incomingEvents.at(-1)?.sequence ?? lastSequence.current;
        }

        if (replayMode) {
          const resolvedCursor = nextCursor ?? cursor;
          setCursor(resolvedCursor);
          if (resolvedCursor >= REPLAY_END_SECONDS) setIsPlaying(false);
        } else {
          if (isTerminalState(game.game.state)) setIsPlaying(false);
          setRefreshCycle((current) => current + 1);
        }
      } catch (cause: unknown) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "The game feed stopped.");
        setIsPlaying(false);
      } finally {
        setIsLoading(false);
      }
    },
    [cursor, gameId, replayMode],
  );

  useEffect(() => {
    if (!isPlaying) return;
    const controller = new AbortController();
    const nextCursor = replayMode
      ? Math.min(cursor + REPLAY_STEP_SECONDS, REPLAY_END_SECONDS)
      : undefined;
    const timer = window.setTimeout(
      () => void updateFrame(nextCursor, controller.signal),
      replayMode ? replayTickMs : livePollMs,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    cursor,
    isPlaying,
    livePollMs,
    refreshCycle,
    replayMode,
    replayTickMs,
    updateFrame,
  ]);

  const situation = gameState.situation;
  const presentation = statePresentation[gameState.game.state];
  const message = stateMessage(gameState);
  const replayComplete =
    replayMode && cursor >= REPLAY_END_SECONDS && !isPlaying && !isLoading;
  const progress = Math.round((cursor / REPLAY_END_SECONDS) * 100);

  function restart() {
    setGameState(initialState);
    setEvents(initialEvents);
    lastSequence.current = initialEvents.at(-1)?.sequence ?? 0;
    setCursor(0);
    setIsLoading(false);
    setError(null);
    setIsPlaying(true);
  }

  function retry() {
    setError(null);
    setIsPlaying(true);
    void updateFrame(replayMode ? cursor : undefined);
  }

  async function copyRoomLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2_000);
  }

  return (
    <main className={styles.room}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="CW Live home">
          <b>CW</b><span>LIVE</span>
        </Link>
        <div className={styles.roomIdentity}>
          <span>{experience?.roomName ?? "MLB GAME ROOM"}</span>
          <strong>
            {gameState.game.awayTeam.abbreviation} at {gameState.game.homeTeam.abbreviation}
          </strong>
        </div>
        {experience?.settingsPath ? (
          <Link className={styles.shareButton} href={experience.settingsPath}>Manage room</Link>
        ) : (
          <button className={styles.shareButton} type="button" onClick={copyRoomLink}>
            {copied ? "Link copied" : "Share room"}
          </button>
        )}
      </header>

      <section className={styles.stage}>
        <div className={styles.sourceBanner}>
          <span>{isReplayProvider ? "REPLAY DATA" : "LIVE DATA"}</span>
          <p>
            {isReplayProvider
              ? "A deterministic demo powered by the CW Live game contract"
              : `Automatic updates from the ${providerName} adapter`}
          </p>
          <small>{updatedTime(gameState.updatedAt)}</small>
        </div>

        {experience && (
          <div className={styles.memberBar}>
            <div>
              <strong>{experience.memberNames.length} {experience.memberNames.length === 1 ? "member" : "members"}</strong>
              <span>{experience.memberNames.join(" · ")}</span>
            </div>
            <span>Private experience</span>
          </div>
        )}

        <section className={styles.scoreboard} aria-live="polite">
          <div className={styles.gameStatus}>
            <span className={`${styles.statusBadge} ${styles[presentation.tone]}`}>
              {presentation.badge}
            </span>
            <b>{gameState.game.stateLabel}</b>
            <small>{gameState.game.venue}</small>
          </div>

          <div className={styles.scoreLine}>
            <div className={styles.team}>
              <span>{gameState.game.awayTeam.abbreviation}</span>
              <strong>{gameState.game.awayTeam.name}</strong>
            </div>
            <div className={styles.score}>{gameState.score.away}</div>
            <div className={styles.scoreDivider}>–</div>
            <div className={styles.score}>{gameState.score.home}</div>
            <div className={`${styles.team} ${styles.homeTeam}`}>
              <span>{gameState.game.homeTeam.abbreviation}</span>
              <strong>{gameState.game.homeTeam.name}</strong>
            </div>
          </div>

          {message && (
            <div className={`${styles.stateMessage} ${styles[presentation.tone]}`}>
              <strong>{presentation.badge}</strong>
              <p>{message}</p>
            </div>
          )}

          {situation && (
            <div className={styles.situationGrid}>
              <div className={styles.matchup}>
                <small>AT BAT</small>
                <strong>{playerName(situation.batter)}</strong>
                <span>vs {playerName(situation.pitcher)}</span>
              </div>

              <div
                className={styles.bases}
                role="img"
                aria-label={baseDescription(gameState)}
              >
                <span className={`${styles.base} ${styles.secondBase} ${situation.bases.second ? styles.occupied : ""}`} />
                <span className={`${styles.base} ${styles.thirdBase} ${situation.bases.third ? styles.occupied : ""}`} />
                <span className={`${styles.base} ${styles.firstBase} ${situation.bases.first ? styles.occupied : ""}`} />
              </div>

              <div className={styles.counts}>
                <div><span>B</span><b>{situation.count.balls}</b></div>
                <div><span>S</span><b>{situation.count.strikes}</b></div>
                <div><span>O</span><b>{situation.count.outs}</b></div>
              </div>
            </div>
          )}

          <div className={styles.lastPlay}>
            <small>LATEST PLAY</small>
            <p>{gameState.lastEvent?.description ?? "Waiting for the first game update."}</p>
          </div>

          {replayMode ? (
            <div className={styles.controls}>
              <button
                type="button"
                onClick={() => setIsPlaying((current) => !current)}
                disabled={replayComplete || isLoading}
              >
                {isPlaying ? "Pause replay" : "Play replay"}
              </button>
              <button type="button" className={styles.secondaryButton} onClick={restart}>
                Restart
              </button>
              <div className={styles.progressBlock}>
                <div className={styles.progressLabels}>
                  <span>
                    {isLoading
                      ? "Updating…"
                      : replayComplete
                        ? "Replay complete"
                        : isPlaying
                          ? "Playing"
                          : "Paused"}
                  </span>
                  <span>{cursor}s / {REPLAY_END_SECONDS}s</span>
                </div>
                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-label="Replay progress"
                  aria-valuemin={0}
                  aria-valuemax={REPLAY_END_SECONDS}
                  aria-valuenow={cursor}
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
              </div>
            </div>
          ) : !isReplayProvider ? (
            <div className={styles.liveControls}>
              <span className={isPlaying ? styles.connected : styles.paused}>
                {isLoading ? "Updating live data…" : isPlaying ? "Auto-refresh on" : "Updates paused"}
              </span>
              {canRefresh && !isTerminalState(gameState.game.state) && (
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => void updateFrame()}
                  disabled={isLoading}
                >
                  Refresh now
                </button>
              )}
            </div>
          ) : null}

          {error && (
            <div className={styles.error} role="alert">
              <div>
                <strong>Live update missed</strong>
                <p>{error} The last confirmed game state is still on screen.</p>
              </div>
              <button type="button" onClick={retry}>Try again</button>
            </div>
          )}
        </section>

        <aside className={styles.timeline}>
          <div className={styles.timelineHeader}>
            <div>
              <small>ROOM FEED</small>
              <h2>Recent plays</h2>
            </div>
            <span>{events.length} {events.length === 1 ? "play" : "plays"}</span>
          </div>
          {events.length ? (
            <ol>
              {[...events].reverse().map((event, index) => (
                <li className={index === 0 ? styles.currentEvent : ""} key={event.id}>
                  <span>
                    {event.inning
                      ? `${event.half === "top" ? "▲" : "▼"} ${event.inning}`
                      : "•"}
                  </span>
                  <div>
                    <p>{event.description}</p>
                    <small>
                      {event.scoreAfter.away}–{event.scoreAfter.home} · #{event.sequence}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className={styles.emptyTimeline}>
              <span>◇</span>
              <p>Plays will appear here as the game unfolds.</p>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
