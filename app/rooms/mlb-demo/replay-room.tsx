"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GameEvent, LiveGameState, Player } from "@/lib/mlb/types";
import styles from "./replay-room.module.css";

export const REPLAY_STEP_SECONDS = 15;
export const REPLAY_END_SECONDS = 45;
export const REPLAY_TICK_MS = 3_500;

interface ApiEnvelope<T> {
  data: T;
  error?: { message?: string };
}

interface ReplayFrameResult {
  game: LiveGameState;
  events: GameEvent[];
}

interface MlbReplayRoomProps {
  gameId: string;
  initialState: LiveGameState;
  initialEvents: GameEvent[];
  autoPlay?: boolean;
  tickMs?: number;
}

async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T>> {
  const body = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok) {
    throw new Error(body.error?.message ?? "The replay feed is unavailable.");
  }
  return body;
}

export async function loadReplayFrame(
  gameId: string,
  atSeconds: number,
  afterSequence: number,
  signal?: AbortSignal,
): Promise<ReplayFrameResult> {
  const encodedGameId = encodeURIComponent(gameId);
  const [gameResponse, eventsResponse] = await Promise.all([
    fetch(`/api/mlb/games/${encodedGameId}?at=${atSeconds}`, { signal }),
    fetch(
      `/api/mlb/games/${encodedGameId}/events?after=${afterSequence}&at=${atSeconds}`,
      { signal },
    ),
  ]);
  const [gameBody, eventsBody] = await Promise.all([
    readEnvelope<LiveGameState>(gameResponse),
    readEnvelope<GameEvent[]>(eventsResponse),
  ]);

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

export function MlbReplayRoom({
  gameId,
  initialState,
  initialEvents,
  autoPlay = true,
  tickMs = REPLAY_TICK_MS,
}: MlbReplayRoomProps) {
  const [gameState, setGameState] = useState(initialState);
  const [events, setEvents] = useState(initialEvents);
  const [cursor, setCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastSequence = useRef(initialEvents.at(-1)?.sequence ?? 0);

  useEffect(() => {
    if (!isPlaying || cursor >= REPLAY_END_SECONDS) return;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setError(null);
      setCursor((current) =>
        Math.min(current + REPLAY_STEP_SECONDS, REPLAY_END_SECONDS),
      );
    }, tickMs);
    return () => window.clearTimeout(timer);
  }, [cursor, isPlaying, tickMs]);

  useEffect(() => {
    if (cursor === 0) return;
    const controller = new AbortController();

    loadReplayFrame(gameId, cursor, lastSequence.current, controller.signal)
      .then(({ game, events: incomingEvents }) => {
        setGameState(game);
        setEvents((current) => mergeEvents(current, incomingEvents));
        if (incomingEvents.length) {
          lastSequence.current = incomingEvents.at(-1)?.sequence ?? lastSequence.current;
        }
        if (cursor >= REPLAY_END_SECONDS) setIsPlaying(false);
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "The replay feed stopped.");
        setIsPlaying(false);
      })
      .finally(() => setIsLoading(false));

    return () => controller.abort();
  }, [cursor, gameId]);

  const situation = gameState.situation;
  const replayComplete = cursor >= REPLAY_END_SECONDS && !isPlaying && !isLoading;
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

  return (
    <main className={styles.room}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="CW Live home">
          <b>CW</b><span>LIVE</span>
        </Link>
        <div className={styles.roomIdentity}>
          <span>PRIVATE ROOM</span>
          <strong>Friday Night Baseball</strong>
        </div>
        <div className={styles.viewerCount}>● 12 watching</div>
      </header>

      <section className={styles.stage}>
        <div className={styles.demoBanner}>
          <span>SYNTHETIC REPLAY</span>
          <p>No live provider or API key — powered by the CW Live contract</p>
        </div>

        <section className={styles.scoreboard} aria-live="polite">
          <div className={styles.gameStatus}>
            <span className={styles.livePulse}>LIVE</span>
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

          <div className={styles.situationGrid}>
            <div className={styles.matchup}>
              <small>AT BAT</small>
              <strong>{playerName(situation?.batter ?? null)}</strong>
              <span>vs {playerName(situation?.pitcher ?? null)}</span>
            </div>

            <div className={styles.bases} role="img" aria-label={baseDescription(gameState)}>
              <span className={`${styles.base} ${styles.secondBase} ${situation?.bases.second ? styles.occupied : ""}`} />
              <span className={`${styles.base} ${styles.thirdBase} ${situation?.bases.third ? styles.occupied : ""}`} />
              <span className={`${styles.base} ${styles.firstBase} ${situation?.bases.first ? styles.occupied : ""}`} />
            </div>

            <div className={styles.counts}>
              <div><span>B</span><b>{situation?.count.balls ?? 0}</b></div>
              <div><span>S</span><b>{situation?.count.strikes ?? 0}</b></div>
              <div><span>O</span><b>{situation?.count.outs ?? 0}</b></div>
            </div>
          </div>

          <div className={styles.lastPlay}>
            <small>LATEST PLAY</small>
            <p>{gameState.lastEvent?.description ?? "Waiting for first pitch."}</p>
          </div>

          <div className={styles.controls}>
            <button
              type="button"
              onClick={() => setIsPlaying((current) => !current)}
              disabled={replayComplete}
            >
              {isPlaying ? "Pause replay" : "Play replay"}
            </button>
            <button type="button" className={styles.secondaryButton} onClick={restart}>
              Restart
            </button>
            <div className={styles.progressBlock}>
              <div className={styles.progressLabels}>
                <span>{isLoading ? "Updating…" : replayComplete ? "Replay complete" : isPlaying ? "Playing" : "Paused"}</span>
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

          {error && <p className={styles.error} role="alert">{error}</p>}
        </section>

        <aside className={styles.timeline}>
          <div className={styles.timelineHeader}>
            <div>
              <small>ROOM FEED</small>
              <h2>Game timeline</h2>
            </div>
            <span>{events.length} plays</span>
          </div>
          <ol>
            {[...events].reverse().map((event, index) => (
              <li className={index === 0 ? styles.currentEvent : ""} key={event.id}>
                <span>{event.inning ? `${event.half === "top" ? "▲" : "▼"} ${event.inning}` : "•"}</span>
                <div>
                  <p>{event.description}</p>
                  <small>{event.scoreAfter.away}–{event.scoreAfter.home} · #{event.sequence}</small>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </section>
    </main>
  );
}
