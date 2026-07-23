import Link from "next/link";
import { getCwService } from "@/lib/cw/server";
import { JoinInviteForm } from "./join-invite-form";
import styles from "../../experiences/experience.module.css";

const stateCopy = {
  expired: {
    eyebrow: "INVITE EXPIRED",
    title: "This link’s time ran out.",
    message: "Ask the host to generate a fresh invite from room settings.",
  },
  closed: {
    eyebrow: "ROOM CLOSED",
    title: "The guest list is closed.",
    message: "The host is not accepting new guests right now.",
  },
  invalid: {
    eyebrow: "INVALID INVITE",
    title: "That invite can’t get you in.",
    message: "Check the full link or ask the host to send it again.",
  },
} as const;

export default async function JoinInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const status = getCwService().getInviteStatus(token);

  if (status.state !== "valid" || !status.invite) {
    const copy = stateCopy[status.state === "valid" ? "invalid" : status.state];
    return (
      <main className={styles.shell}>
        <nav className={styles.nav}>
          <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
        </nav>
        <div className={styles.stateWrap}>
          <section className={styles.stateCard}>
            <p className={styles.eyebrow}>{copy.eyebrow}</p>
            <h1>{copy.title}</h1>
            <p>{copy.message}</p>
            <Link className={styles.button} href="/">Return to CW Live</Link>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.shell}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
      </nav>
      <div className={styles.authWrap}>
        <section className={styles.authCard}>
          <p className={styles.eyebrow}>YOU’RE INVITED</p>
          <h1>Join {status.invite.roomName}.</h1>
          <p>
            {status.invite.hostName} invited you into a private MLB room. Pick a display name and you’re in—no account needed.
          </p>
          <JoinInviteForm token={token} />
        </section>
      </div>
    </main>
  );
}
