"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import type { GameSummary } from "@/lib/mlb/types";
import styles from "../experience.module.css";

interface RoomEnvelope {
  data?: { id: string };
  error?: { message?: string };
}

export function NewExperienceForm({
  games,
  date,
}: {
  games: GameSummary[];
  date: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("name"), gameId: form.get("gameId") }),
    });
    const body = (await response.json()) as RoomEnvelope;
    if (!response.ok || !body.data) {
      setError(body.error?.message ?? "Unable to create the room.");
      setBusy(false);
      return;
    }
    router.push(`/experiences/${body.data.id}/settings?created=1`);
    router.refresh();
  }

  return (
    <form className={styles.form} onSubmit={createRoom}>
      <section className={styles.settingsCard}>
        <div className={styles.field}>
          <label htmlFor="room-name">Room name</label>
          <input
            id="room-name"
            name="name"
            placeholder="Friday Night Baseball"
            required
            minLength={3}
            maxLength={80}
          />
        </div>
      </section>

      <div className={styles.sectionTitle}>
        <div>
          <h2>MLB games on {date}</h2>
          <p>Select the game this room will follow.</p>
        </div>
      </div>

      {games.length ? (
        <section className={styles.gameList}>
          {games.map((game, index) => (
            <label className={styles.gameOption} key={game.id}>
              <input type="radio" name="gameId" value={game.id} defaultChecked={index === 0} />
              <span>
                <b>{game.awayTeam.name} at {game.homeTeam.name}</b>
                <span>{game.venue} · {game.stateLabel}</span>
              </span>
              <strong>{game.awayTeam.abbreviation} @ {game.homeTeam.abbreviation}</strong>
            </label>
          ))}
        </section>
      ) : (
        <p className={styles.error}>No MLB games were found for this date.</p>
      )}

      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.button} type="submit" disabled={busy || !games.length}>
        {busy ? "Creating room…" : "Create room and invite people"}
      </button>
    </form>
  );
}
