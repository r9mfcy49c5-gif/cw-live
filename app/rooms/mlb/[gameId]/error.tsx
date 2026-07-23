"use client";

import Link from "next/link";
import styles from "../game-room.module.css";

export default function GameRoomError({ reset }: { reset: () => void }) {
  return (
    <main className={styles.errorShell}>
      <section className={styles.errorShellCard}>
        <span>CW LIVE · FEED ERROR</span>
        <h1>The game feed is on the bench</h1>
        <p>
          We couldn’t load this room’s first update. Try the feed again or head
          back to the CW Live lobby.
        </p>
        <button type="button" onClick={reset}>Try again</button>
        <p><Link href="/">Return to home</Link></p>
      </section>
    </main>
  );
}
