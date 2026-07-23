import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentHost } from "@/lib/cw/server";
import { getCwStore } from "@/lib/cw/store";
import { RoomSettings } from "./room-settings";
import styles from "../../experience.module.css";

export default async function RoomSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { roomId } = await params;
  const host = await getCurrentHost();
  if (!host) redirect(`/sign-in?next=/experiences/${roomId}/settings`);
  const store = getCwStore();
  const room = store.getRoom(roomId);
  if (!room || room.hostUserId !== host.id) notFound();
  const members = store.listMembers(roomId);
  const created = (await searchParams).created === "1";

  return (
    <main className={styles.shell}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
        <div className={styles.navLinks}>
          <Link href={`/experiences/${room.id}`}>Open room</Link>
          <Link href="/experiences">Your rooms</Link>
        </div>
      </nav>
      <div className={styles.content}>
        <header className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>{created ? "ROOM CREATED" : "HOST CONTROLS"}</p>
            <h1>{created ? "Now bring in your people." : `Manage ${room.name}.`}</h1>
            <p>Set the room name and access, create expiring invites, and manage the guest list.</p>
          </div>
          <Link className={styles.button} href={`/experiences/${room.id}`}>Open live room</Link>
        </header>
        <RoomSettings room={room} initialMembers={members} />
      </div>
    </main>
  );
}
