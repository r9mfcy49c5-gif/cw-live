import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentHost, getCurrentRoomViewer } from "@/lib/cw/server";
import { getCwStore } from "@/lib/cw/store";
import { getMlbProvider } from "@/lib/mlb/providers";
import { MlbGameRoom } from "@/app/rooms/mlb/game-room";
import styles from "../experience.module.css";

export default async function ExperienceRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const store = getCwStore();
  const room = store.getRoom(roomId);
  if (!room) notFound();
  const viewer = await getCurrentRoomViewer(roomId);

  if (!viewer) {
    const host = await getCurrentHost();
    return (
      <main className={styles.shell}>
        <nav className={styles.nav}>
          <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
        </nav>
        <div className={styles.stateWrap}>
          <section className={styles.stateCard}>
            <p className={styles.eyebrow}>PRIVATE EXPERIENCE</p>
            <h1>This room needs an invite.</h1>
            <p>
              Join from the secure link the host sent you. Room URLs alone do not grant access.
            </p>
            <Link
              className={styles.button}
              href={host ? "/experiences" : `/sign-in?next=/experiences/${roomId}`}
            >
              {host ? "Return to your rooms" : "Host sign in"}
            </Link>
          </section>
        </div>
      </main>
    );
  }

  const provider = getMlbProvider();
  const replayOptions = provider.name === "replay" ? { atSeconds: 0 } : {};
  const initialState = await provider.getGame(room.gameId, replayOptions);
  if (!initialState) notFound();
  const [initialEvents, members] = await Promise.all([
    provider.getEvents(room.gameId, replayOptions),
    Promise.resolve(store.listMembers(roomId)),
  ]);

  return (
    <MlbGameRoom
      gameId={room.gameId}
      providerName={provider.name}
      initialState={initialState}
      initialEvents={initialEvents}
      experience={{
        roomName: room.name,
        memberNames: members.map((member) => member.displayName),
        ...(viewer.isHost ? { settingsPath: `/experiences/${room.id}/settings` } : {}),
      }}
    />
  );
}
