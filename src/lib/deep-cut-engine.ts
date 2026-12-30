import { DEEP_CUT_INDIA } from "@/data/deep-cut-india";
import { DEEP_CUT_INTL } from "@/data/deep-cut-intl";
import type { DeepCutAnswer, DeepCutPrompt } from "@/data/types";

export const ALL_DEEP_CUT_PROMPTS: DeepCutPrompt[] = [
  ...DEEP_CUT_INDIA,
  ...DEEP_CUT_INTL,
];

const PROMPT_BY_ID = new Map<string, DeepCutPrompt>(
  ALL_DEEP_CUT_PROMPTS.map((p) => [p.id, p]),
);

export function getDeepCutPromptById(id: string): DeepCutPrompt | undefined {
  return PROMPT_BY_ID.get(id);
}

export function getDeepCutPool(mode: "india" | "international"): DeepCutPrompt[] {
  return mode === "india" ? DEEP_CUT_INDIA : DEEP_CUT_INTL;
}

/** Deterministic PRNG (Mulberry32) */
function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function selectDeepCutDeck(
  mode: "india" | "international",
  deckType: "daily" | "shuffle",
  seedOverride?: string,
): DeepCutPrompt[] {
  const pool = [...getDeepCutPool(mode)];
  const seedKey =
    deckType === "daily"
      ? `deepdown-daily-${getTodayKey()}-${mode}`
      : seedOverride ?? `deepdown-shuffle-${Date.now()}-${Math.random()}`;
  const rng = seededRandom(hashString(seedKey));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 7);
}

export function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

export interface MatchResult {
  matched: boolean;
  answer: DeepCutAnswer | null;
  matchType: "exact" | "alias" | "fuzzy" | "none";
}

export function matchDeepCutAnswer(
  prompt: DeepCutPrompt,
  rawInput: string,
): MatchResult {
  const cleaned = rawInput.trim();
  if (!cleaned) return { matched: false, answer: null, matchType: "none" };

  // Preserve special symbol answers like C++, C#, F#
  const rawLower = cleaned.toLowerCase().trim();
  const normalized = normalizeText(cleaned);

  // 1. Exact raw match (handles C++, C#, F#, etc.)
  for (const ans of prompt.answers) {
    if (ans.canonical.toLowerCase() === rawLower) {
      return { matched: true, answer: ans, matchType: "exact" };
    }
    for (const alias of ans.aliases) {
      if (alias.toLowerCase() === rawLower) {
        return { matched: true, answer: ans, matchType: "alias" };
      }
    }
  }

  if (!normalized) return { matched: false, answer: null, matchType: "none" };

  // 2. Normalized exact canonical match
  for (const ans of prompt.answers) {
    if (normalizeText(ans.canonical) === normalized) {
      return { matched: true, answer: ans, matchType: "exact" };
    }
  }

  // 3. Normalized alias match
  for (const ans of prompt.answers) {
    for (const alias of ans.aliases) {
      if (normalizeText(alias) === normalized) {
        return { matched: true, answer: ans, matchType: "alias" };
      }
    }
  }

  // 4. Conservative fuzzy match (never fuzz-match short 1–4 char tokens)
  if (normalized.length >= 5) {
    let bestAns: DeepCutAnswer | null = null;
    let bestDist = Infinity;

    for (const ans of prompt.answers) {
      const candidates = [ans.canonical, ...ans.aliases];
      for (const candidate of candidates) {
        const candNorm = normalizeText(candidate);
        if (candNorm.length < 5) continue;
        const maxDist = candNorm.length >= 9 && normalized.length >= 9 ? 2 : 1;
        if (Math.abs(candNorm.length - normalized.length) > maxDist) continue;
        const d = levenshtein(normalized, candNorm);
        if (d <= maxDist && d < bestDist) {
          bestDist = d;
          bestAns = ans;
        }
      }
    }

    if (bestAns) {
      return { matched: true, answer: bestAns, matchType: "fuzzy" };
    }
  }

  return { matched: false, answer: null, matchType: "none" };
}

export type DepthTier =
  | "Abyssal Rare"
  | "Obsidian Rift"
  | "Basalt Trench"
  | "Twilight Ledge"
  | "Surface Shelf"
  | "Uncharted Miss";

export function getDepthTier(meters: number): DepthTier {
  if (meters <= 0) return "Uncharted Miss";
  if (meters >= 920) return "Abyssal Rare";
  if (meters >= 750) return "Obsidian Rift";
  if (meters >= 500) return "Basalt Trench";
  if (meters >= 250) return "Twilight Ledge";
  return "Surface Shelf";
}

export interface DepthDistributionItem {
  canonical: string;
  sharePct: number;
  depthMeters: number;
}

export interface DeepCutScoreResult {
  matched: boolean;
  canonical: string | null;
  matchType: "exact" | "alias" | "fuzzy" | "none";
  depthMeters: number;
  rarityPct: number;
  tier: DepthTier;
  trivia?: string;
  crowdTop3: DepthDistributionItem[];
  deepestGems: DepthDistributionItem[];
}

function weightToDepth(share: number): number {
  // Inverse-log curve tuned so common answers (~8–12%) land 120–320m,
  // mid answers (~1.5–4%) land 450–700m, rare gems (<0.5%) reach 880–1000m.
  const clamped = Math.max(0.0004, Math.min(0.4, share));
  const raw = 1000 - Math.log10(clamped / 0.0004) * 320;
  return Math.max(60, Math.min(1000, Math.round(raw)));
}

export function calculateDepthScore(
  prompt: DeepCutPrompt,
  rawInput: string,
  liveCounts: Record<string, number> = {},
): DeepCutScoreResult {
  const match = matchDeepCutAnswer(prompt, rawInput);

  // Blend static priors with live Supabase counts
  const weighted = prompt.answers.map((ans) => {
    const live = Number(liveCounts[ans.canonical] ?? 0);
    const total = Math.max(0.5, ans.baseWeight + (Number.isFinite(live) ? live * 4 : 0));
    return { ans, total };
  });

  const sumWeight = weighted.reduce((acc, w) => acc + w.total, 0) || 1;
  const enriched: DepthDistributionItem[] = weighted.map(({ ans, total }) => {
    const share = total / sumWeight;
    return {
      canonical: ans.canonical,
      sharePct: Math.round(share * 1000) / 10,
      depthMeters: weightToDepth(share),
    };
  });

  const sortedByCommon = [...enriched].sort((a, b) => b.sharePct - a.sharePct);
  const sortedByRare = [...enriched].sort((a, b) => a.sharePct - b.sharePct);

  const crowdTop3 = sortedByCommon.slice(0, 3);
  const deepestGems = sortedByRare.slice(0, 2);

  if (!match.matched || !match.answer) {
    return {
      matched: false,
      canonical: null,
      matchType: "none",
      depthMeters: 0,
      rarityPct: 0,
      tier: "Uncharted Miss",
      crowdTop3,
      deepestGems,
    };
  }

  const found = enriched.find((e) => e.canonical === match.answer!.canonical);
  const sharePct = found ? found.sharePct : 0.1;
  const depthMeters = found ? found.depthMeters : 980;

  return {
    matched: true,
    canonical: match.answer.canonical,
    matchType: match.matchType,
    depthMeters,
    rarityPct: sharePct,
    tier: getDepthTier(depthMeters),
    trivia: match.answer.trivia,
    crowdTop3,
    deepestGems,
  };
}
