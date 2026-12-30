import { SIZE_INDIA } from "@/data/size-india";
import { SIZE_INTL } from "@/data/size-intl";
import type { SizePrompt } from "@/data/types";
import { getTodayKey, hashString } from "@/lib/deep-cut-engine";

export const ALL_SIZE_PROMPTS: SizePrompt[] = [...SIZE_INDIA, ...SIZE_INTL];

const SIZE_BY_ID = new Map<string, SizePrompt>(
  ALL_SIZE_PROMPTS.map((p) => [p.id, p]),
);

export function getSizePromptById(id: string): SizePrompt | undefined {
  return SIZE_BY_ID.get(id);
}

export function getSizePool(mode: "india" | "international"): SizePrompt[] {
  return mode === "india" ? SIZE_INDIA : SIZE_INTL;
}

function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function selectSizeDeck(
  mode: "india" | "international",
  deckType: "daily" | "shuffle",
  seedOverride?: string,
): SizePrompt[] {
  const pool = [...getSizePool(mode)];
  const seedKey =
    deckType === "daily"
      ? `truescale-daily-${getTodayKey()}-${mode}`
      : seedOverride ?? `truescale-shuffle-${Date.now()}-${Math.random()}`;
  const rng = seededRandom(hashString(seedKey));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 7);
}

export type PrecisionTier =
  | "Micrometer"
  | "Craftsman"
  | "Surveyor"
  | "Ballpark"
  | "Off-Scale";

export function getPrecisionTier(score: number): PrecisionTier {
  if (score >= 920) return "Micrometer";
  if (score >= 760) return "Craftsman";
  if (score >= 560) return "Surveyor";
  if (score >= 320) return "Ballpark";
  return "Off-Scale";
}

export interface SizeScoreResult {
  guess: number;
  actualValue: number;
  errorPct: number;
  score: number;
  tier: PrecisionTier;
  direction: "exact" | "low" | "high";
}

export function scoreSizeEstimate(
  guess: number,
  actualValue: number,
): SizeScoreResult {
  const safeGuess = Math.max(guess, 1e-6);
  const ratioError = Math.abs(Math.log(safeGuess / actualValue));
  const score = Math.max(0, Math.min(1000, Math.round(1000 * Math.exp(-2.6 * ratioError))));
  const errorPct =
    Math.round((Math.abs(safeGuess - actualValue) / actualValue) * 1000) / 10;

  let direction: "exact" | "low" | "high" = "exact";
  if (errorPct >= 0.5) {
    direction = safeGuess < actualValue ? "low" : "high";
  }

  return {
    guess: safeGuess,
    actualValue,
    errorPct,
    score,
    tier: getPrecisionTier(score),
    direction,
  };
}

export function sliderToValue(prompt: SizePrompt, pct01: number): number {
  const clamped = Math.max(0, Math.min(1, pct01));
  let raw: number;
  if (prompt.useLogScale) {
    const minL = Math.log(prompt.minScale);
    const maxL = Math.log(prompt.maxScale);
    raw = Math.exp(minL + clamped * (maxL - minL));
  } else {
    raw = prompt.minScale + clamped * (prompt.maxScale - prompt.minScale);
  }
  const snapped = Math.round(raw / prompt.step) * prompt.step;
  const decimals = prompt.step < 1 ? (String(prompt.step).split(".")[1]?.length ?? 1) : 0;
  return Number(Math.max(prompt.minScale, Math.min(prompt.maxScale, snapped)).toFixed(decimals));
}

export function valueToSlider(prompt: SizePrompt, value: number): number {
  const clamped = Math.max(prompt.minScale, Math.min(prompt.maxScale, value));
  if (prompt.useLogScale) {
    const minL = Math.log(prompt.minScale);
    const maxL = Math.log(prompt.maxScale);
    return (Math.log(clamped) - minL) / (maxL - minL);
  }
  return (clamped - prompt.minScale) / (prompt.maxScale - prompt.minScale);
}

export function formatMetricValue(value: number, unitShort: string): string {
  const formatted =
    value >= 1000
      ? Math.round(value).toLocaleString("en-IN")
      : value % 1 === 0
        ? String(value)
        : value.toFixed(value < 10 ? 2 : 1).replace(/\.?0+$/, "");
  return unitShort ? `${formatted} ${unitShort}` : formatted;
}
