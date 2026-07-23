import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMlbProvider } from "@/lib/mlb/providers";
import { MlbGameRoom } from "../game-room";

export const metadata: Metadata = {
  title: "MLB Game Room | CW Live",
  description: "A shareable, automatically updating MLB game room.",
};

export default async function MlbGameRoomPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const provider = getMlbProvider();
  const replayOptions = provider.name === "replay" ? { atSeconds: 0 } : {};
  const initialState = await provider.getGame(gameId, replayOptions);

  if (!initialState) notFound();
  const initialEvents = await provider.getEvents(gameId, replayOptions);

  return (
    <MlbGameRoom
      gameId={gameId}
      providerName={provider.name}
      initialState={initialState}
      initialEvents={initialEvents}
    />
  );
}
