export interface DeepCutRoundRecord {
  roundIndex: number;
  promptId: string;
  category: string;
  prompt: string;
  rawInput: string;
  canonical: string | null;
  depthMeters: number;
  rarityPct: number;
  tier: string;
  timedOut?: boolean;
}

export interface SizeRoundRecord {
  roundIndex: number;
  promptId: string;
  category: string;
  title: string;
  unitShort: string;
  guess: number;
  actualValue: number;
  errorPct: number;
  score: number;
  tier: string;
}

export interface DuelRoundRecord {
  roundIndex: number;
  promptLabel: string;
  player1Answer: string;
  player1Score: number;
  player2Answer: string;
  player2Score: number;
}

export interface LocalScorecard {
  id: string;
  gameType: "deep-cut" | "size-estimator" | "rival-duel";
  subGame?: "deep-cut" | "size-estimator";
  mode: "india" | "international";
  deckType: "daily" | "shuffle" | "duel";
  dateKey: string;
  completedAt: string;
  totalScore: number;
  maxScore: number;
  rankLabel: string;
  deepCutRounds?: DeepCutRoundRecord[];
  sizeRounds?: SizeRoundRecord[];
  duelMeta?: {
    roomCode?: string;
    player1Name: string;
    player1Total: number;
    player2Name: string;
    player2Total: number;
    winner: "p1" | "p2" | "tie";
    rounds: DuelRoundRecord[];
  };
}

const STORAGE_KEY = "deepdown_scorecards_v1";
const MAX_ENTRIES = 100;

export function getScorecards(): LocalScorecard[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalScorecard =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as LocalScorecard).id === "string" &&
        typeof (item as LocalScorecard).totalScore === "number",
    );
  } catch {
    return [];
  }
}

export function saveScorecard(card: LocalScorecard): LocalScorecard[] {
  if (typeof window === "undefined") return [];
  try {
    const existing = getScorecards().filter((c) => c.id !== card.id);
    const next = [card, ...existing].slice(0, MAX_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function clearAllLocalData(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem("deepdown_sound_muted");
    window.localStorage.removeItem("deepdown_duel_sessions_v1");
  } catch {
    // ignore storage errors
  }
}

export function getOverallRank(totalScore: number, gameType: "deep-cut" | "size-estimator"): string {
  if (gameType === "deep-cut") {
    if (totalScore >= 5800) return "Abyssal Cartographer";
    if (totalScore >= 4600) return "Trench Archivist";
    if (totalScore >= 3400) return "Deepwater Scout";
    if (totalScore >= 2000) return "Shelf Diver";
    return "Surface Skimmer";
  }
  if (totalScore >= 6000) return "Master Metrologist";
  if (totalScore >= 4800) return "Brass Vernier";
  if (totalScore >= 3500) return "Field Surveyor";
  if (totalScore >= 2200) return "Drafting Apprentice";
  return "Rough Eyeballer";
}

export function computeSummaryStats(cards: LocalScorecard[]) {
  const deepCut = cards.filter((c) => c.gameType === "deep-cut");
  const sizeEst = cards.filter((c) => c.gameType === "size-estimator");
  const duels = cards.filter((c) => c.gameType === "rival-duel");

  const bestDeepCut = deepCut.reduce((m, c) => Math.max(m, c.totalScore), 0);
  const bestSize = sizeEst.reduce((m, c) => Math.max(m, c.totalScore), 0);
  const duelWins = duels.filter((d) => d.duelMeta?.winner === "p1").length;

  // Daily streak computed from unique dateKeys across solo daily runs
  const dailyDates = Array.from(
    new Set(cards.filter((c) => c.deckType === "daily").map((c) => c.dateKey)),
  ).sort((a, b) => (a < b ? 1 : -1));

  let streak = 0;
  if (dailyDates.length > 0) {
    const today = new Date();
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    for (let i = 0; i < dailyDates.length; i += 1) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      const expected = `${y}-${m}-${d}`;
      if (dailyDates[i] === expected) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
        const y2 = cursor.getFullYear();
        const m2 = String(cursor.getMonth() + 1).padStart(2, "0");
        const d2 = String(cursor.getDate()).padStart(2, "0");
        if (dailyDates[i] === `${y2}-${m2}-${d2}`) {
          streak += 1;
          cursor.setDate(cursor.getDate() - 1);
        } else {
          break;
        }
      } else {
        break;
      }
    }
  }

  return {
    totalRuns: cards.length,
    deepCutCount: deepCut.length,
    bestDeepCut,
    sizeCount: sizeEst.length,
    bestSize,
    duelCount: duels.length,
    duelWins,
    streak,
  };
}
