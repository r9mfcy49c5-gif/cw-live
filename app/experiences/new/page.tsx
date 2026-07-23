import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentHost } from "@/lib/cw/server";
import { getMlbProvider } from "@/lib/mlb/providers";
import { NewExperienceForm } from "./new-experience-form";
import styles from "../experience.module.css";

export default async function NewExperiencePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const host = await getCurrentHost();
  if (!host) redirect("/sign-in?next=/experiences/new");
  const provider = getMlbProvider();
  const requestedDate = (await searchParams).date;
  const date =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : provider.name === "replay"
        ? "2026-07-22"
        : new Date().toISOString().slice(0, 10);
  const gamePriority = {
    scheduled: 0,
    warmup: 0,
    live: 1,
    delayed: 2,
    suspended: 2,
    stale: 2,
    final: 3,
    canceled: 4,
    unavailable: 4,
  } as const;
  const games = (await provider.listGames({ date })).sort(
    (left, right) =>
      gamePriority[left.state] - gamePriority[right.state] ||
      left.startsAt.localeCompare(right.startsAt),
  );

  return (
    <main className={styles.shell}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
        <div className={styles.navLinks}>
          <Link href="/experiences">Your rooms</Link>
        </div>
      </nav>
      <div className={styles.content}>
        <header className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>CREATE AN EXPERIENCE</p>
            <h1>Choose the game. Name the room.</h1>
            <p>Your guests will join from a secure invite link—no account setup required.</p>
          </div>
        </header>
        <NewExperienceForm games={games} date={date} />
      </div>
    </main>
  );
}
