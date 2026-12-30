import type { Metadata } from "next";
import { DeepCutGame } from "@/components/DeepCutGame";
import type { GameMode } from "@/lib/games-registry";

export const metadata: Metadata = {
  title: "Deep Cut — 7-Question Rarity Trivia",
  description:
    "Skip the obvious answer. Dig for the rarest valid reply across 7 prompts in India or International mode and save your official scorecard locally.",
};

export default async function DeepCutPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const initialMode: GameMode =
    params.mode === "international" ? "international" : "india";
  return <DeepCutGame initialMode={initialMode} />;
}
