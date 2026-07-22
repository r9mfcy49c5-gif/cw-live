import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMlbProvider } from "@/lib/mlb/providers";
import { MlbReplayRoom } from "./replay-room";

const demoGameId = "cw-mlb-20260722-bos-nyy";

export const metadata: Metadata = {
  title: "MLB Replay Room | CW Live",
  description: "A deterministic live-game room powered by the CW Live MLB contract.",
};

export default async function MlbDemoPage() {
  const provider = getMlbProvider();
  const [initialState, initialEvents] = await Promise.all([
    provider.getGame(demoGameId, { atSeconds: 0 }),
    provider.getEvents(demoGameId, { atSeconds: 0 }),
  ]);

  if (!initialState) notFound();

  return (
    <MlbReplayRoom
      gameId={demoGameId}
      initialState={initialState}
      initialEvents={initialEvents}
    />
  );
}
