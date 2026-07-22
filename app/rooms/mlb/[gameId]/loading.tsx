import styles from "../game-room.module.css";

export default function LoadingGameRoom() {
  return (
    <main className={styles.shell} aria-busy="true" aria-live="polite">
      <section className={styles.shellCard}>
        <span>CW LIVE · MLB</span>
        <h1>Warming up the room</h1>
        <p>Loading the latest score, game situation, and recent plays.</p>
        <div className={styles.loadingBar} />
      </section>
    </main>
  );
}
