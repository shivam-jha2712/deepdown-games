import type { Metadata } from "next";
import { RivalDuelClient } from "@/components/RivalDuelClient";
import type { GameMode, PlayableGameType } from "@/lib/games-registry";

export const metadata: Metadata = {
  title: "Rival Duel — Compete With a Friend",
  description:
    "Challenge a friend on the exact same 7 questions across Deep Cut or True Scale using an online room code, async link, or local Pass & Play.",
};

export default async function RivalDuelPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; game?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const initialRoomCode = (params.room || "").trim().toUpperCase().slice(0, 6);
  const initialGame: PlayableGameType =
    params.game === "size-estimator" ? "size-estimator" : "deep-cut";
  const initialMode: GameMode =
    params.mode === "international" ? "international" : "india";

  return (
    <RivalDuelClient
      initialRoomCode={initialRoomCode}
      initialGame={initialGame}
      initialMode={initialMode}
    />
  );
}
