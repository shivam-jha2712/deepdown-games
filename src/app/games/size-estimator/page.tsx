import type { Metadata } from "next";
import { SizeEstimatorGame } from "@/components/SizeEstimatorGame";
import type { GameMode } from "@/lib/games-registry";

export const metadata: Metadata = {
  title: "True Scale — Precision Size Estimator",
  description:
    "Slide a calibrated vernier caliper to estimate real heights, spans, distances, and capacities across India and International editions.",
};

export default async function SizeEstimatorPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const initialMode: GameMode =
    params.mode === "international" ? "international" : "india";
  return <SizeEstimatorGame initialMode={initialMode} />;
}
