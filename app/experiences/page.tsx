import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentHost } from "@/lib/cw/server";
import { getCwStore } from "@/lib/cw/store";
import { SignOutButton } from "./sign-out-button";
import styles from "./experience.module.css";

export default async function ExperiencesPage() {
  const host = await getCurrentHost();
  if (!host) redirect("/sign-in?next=/experiences");
  const rooms = getCwStore().listRoomsForHost(host.id);

  return (
    <main className={styles.shell}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
        <div className={styles.navLinks}>
          <Link href="/experiences/new">Create room</Link>
          <SignOutButton />
        </div>
      </nav>
      <div className={styles.content}>
        <header className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>WELCOME BACK, {host.name.toUpperCase()}</p>
            <h1>Your rooms. Your people. Every pitch.</h1>
            <p>Open a live experience, manage the guest list, or spin up the next one.</p>
          </div>
          <Link href="/experiences/new" className={styles.button}>＋ Create MLB room</Link>
        </header>

        {rooms.length ? (
          <section className={styles.grid} aria-label="Your hosted rooms">
            {rooms.map((room) => (
              <article className={styles.roomCard} key={room.id}>
                <div className={styles.roomCardHeader}>
                  <div>
                    <small>MLB EXPERIENCE</small>
                    <h2>{room.name}</h2>
                  </div>
                  <span className={styles.badge}>{room.access === "invite" ? "INVITE ONLY" : "CLOSED"}</span>
                </div>
                <p>{room.gameId}</p>
                <small>Created {room.createdAt.slice(0, 10)}</small>
                <div className={styles.cardActions}>
                  <Link className={styles.button} href={`/experiences/${room.id}`}>Open room</Link>
                  <Link className={styles.secondaryButton} href={`/experiences/${room.id}/settings`}>Manage</Link>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className={styles.stateCard}>
            <p className={styles.eyebrow}>FIRST ROOM</p>
            <h1>Pick a game and make it yours.</h1>
            <p>You don’t have any hosted rooms yet. Your first one takes less than a minute.</p>
            <Link href="/experiences/new" className={styles.button}>Choose an MLB game</Link>
          </section>
        )}
      </div>
    </main>
  );
}
