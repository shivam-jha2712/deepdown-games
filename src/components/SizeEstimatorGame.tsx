"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Shuffle,
  Users,
  Ruler,
} from "lucide-react";
import type { SizePrompt } from "@/data/types";
import type { GameMode } from "@/lib/games-registry";
import { getTodayKey } from "@/lib/deep-cut-engine";
import {
  formatMetricValue,
  scoreSizeEstimate,
  selectSizeDeck,
  sliderToValue,
  type SizeScoreResult,
} from "@/lib/size-engine";
import {
  getOverallRank,
  saveScorecard,
  type LocalScorecard,
  type SizeRoundRecord,
} from "@/lib/local-scorecard";
import { ModeToggle } from "./ModeToggle";
import { VernierCaliper } from "./VernierCaliper";
import { ScorecardSheet } from "./ScorecardSheet";
import { playClick, playRevealChime } from "@/lib/sound";

interface SizeEstimatorGameProps {
  initialMode?: GameMode;
}

interface RevealPayload extends SizeScoreResult {
  fact: string;
  community?: { totalPlays: number; avgErrorPct: number; avgScore: number } | null;
}

export function SizeEstimatorGame({ initialMode = "india" }: SizeEstimatorGameProps) {
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [deckType, setDeckType] = useState<"daily" | "shuffle">("daily");
  const [deck, setDeck] = useState<SizePrompt[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [guess, setGuess] = useState<number>(100);
  const [submitting, setSubmitting] = useState(false);
  const [reveal, setReveal] = useState<RevealPayload | null>(null);
  const [records, setRecords] = useState<SizeRoundRecord[]>([]);
  const [completedCard, setCompletedCard] = useState<LocalScorecard | null>(null);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [challengeUrl, setChallengeUrl] = useState<string | null>(null);

  const startNewRun = useCallback((nextMode: GameMode, nextDeckType: "daily" | "shuffle") => {
    const prompts = selectSizeDeck(
      nextMode,
      nextDeckType,
      nextDeckType === "shuffle" ? `sz-${Date.now()}-${Math.random()}` : undefined,
    );
    setMode(nextMode);
    setDeckType(nextDeckType);
    setDeck(prompts);
    setRoundIndex(0);
    setGuess(prompts[0] ? sliderToValue(prompts[0], 0.5) : 100);
    setReveal(null);
    setRecords([]);
    setCompletedCard(null);
    setChallengeUrl(null);
  }, []);

  useEffect(() => {
    startNewRun(initialMode, "daily");
  }, [initialMode, startNewRun]);

  const currentPrompt = deck[roundIndex];

  const handleLockEstimate = async () => {
    if (!currentPrompt || submitting || reveal) return;
    setSubmitting(true);

    let payload: RevealPayload;
    try {
      const res = await fetch("/api/size-estimator/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptId: currentPrompt.id, guess }),
      });
      if (res.ok) {
        payload = (await res.json()) as RevealPayload;
      } else {
        payload = {
          ...scoreSizeEstimate(guess, currentPrompt.actualValue),
          fact: currentPrompt.fact,
        };
      }
    } catch {
      payload = {
        ...scoreSizeEstimate(guess, currentPrompt.actualValue),
        fact: currentPrompt.fact,
      };
    }

    setReveal(payload);
    setSubmitting(false);
    playRevealChime(payload.score / 1000);

    const rec: SizeRoundRecord = {
      roundIndex,
      promptId: currentPrompt.id,
      category: currentPrompt.category,
      title: currentPrompt.title,
      unitShort: currentPrompt.unitShort,
      guess: payload.guess,
      actualValue: payload.actualValue,
      errorPct: payload.errorPct,
      score: payload.score,
      tier: payload.tier,
    };
    setRecords((prev) => [...prev, rec]);
  };

  const handleNext = () => {
    playClick();
    if (roundIndex >= 6) {
      const total = records.reduce((acc, r) => acc + r.score, 0);
      const card: LocalScorecard = {
        id: `sz-${Date.now()}`,
        gameType: "size-estimator",
        mode,
        deckType,
        dateKey: getTodayKey(),
        completedAt: new Date().toISOString(),
        totalScore: total,
        maxScore: 7000,
        rankLabel: getOverallRank(total, "size-estimator"),
        sizeRounds: records,
      };
      saveScorecard(card);
      setCompletedCard(card);
      return;
    }

    const nextIdx = roundIndex + 1;
    setRoundIndex(nextIdx);
    const nextPrompt = deck[nextIdx];
    setGuess(nextPrompt ? sliderToValue(nextPrompt, 0.5) : 100);
    setReveal(null);
  };

  const handleChallengeFriend = async () => {
    if (!deck.length) return;
    setCreatingChallenge(true);
    try {
      const res = await fetch("/api/duel/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameType: "size-estimator",
          mode,
          hostName: "Host",
          deckType,
          customPromptIds: deck.map((p) => p.id),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { code: string };
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        setChallengeUrl(`${origin}/games/rival-duel?room=${data.code}`);
      }
    } finally {
      setCreatingChallenge(false);
    }
  };

  const runningScore = records.reduce((sum, r) => sum + r.score, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Controls */}
      <div className="mb-8 flex flex-col gap-4 border-b border-[#e2c588]/12 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
            Precision Instrument · 7 Questions
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#efeae0] sm:text-4xl">
            True Scale
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ModeToggle
            value={mode}
            onChange={(nextMode) => startNewRun(nextMode, deckType)}
            label="True Scale edition"
          />

          <div className="surface-recessed inline-flex rounded-lg p-1">
            <button
              type="button"
              onClick={() => {
                playClick();
                startNewRun(mode, "daily");
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                deckType === "daily"
                  ? "bg-[#e2c588]/18 text-[#f0dfba]"
                  : "text-[#9c968a] hover:text-[#efeae0]"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Daily 7
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                startNewRun(mode, "shuffle");
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                deckType === "shuffle"
                  ? "bg-[#e2c588]/18 text-[#f0dfba]"
                  : "text-[#9c968a] hover:text-[#efeae0]"
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle 7
            </button>
          </div>

          <Link
            href={`/games/rival-duel?game=size-estimator&mode=${mode}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2c588]/22 bg-[#14171f] px-3 py-2 text-xs font-medium text-[#e2d9c5] hover:border-[#e2c588]/50"
          >
            <Users className="h-3.5 w-3.5 text-[#c49d56]" />
            Duel a Friend
          </Link>
        </div>
      </div>

      {completedCard ? (
        <ScorecardSheet
          card={completedCard}
          onPlayAgain={() => startNewRun(mode, "shuffle")}
          onSwitchMode={() =>
            startNewRun(mode === "india" ? "international" : "india", deckType)
          }
          onChallengeFriend={handleChallengeFriend}
          creatingChallenge={creatingChallenge}
          challengeUrl={challengeUrl}
        />
      ) : !currentPrompt ? (
        <div className="surface-slate rounded-xl p-10 text-center text-sm text-[#a6a095]">
          Zeroing caliper…
        </div>
      ) : (
        <div className="space-y-6">
          {/* Prompt Header Card */}
          <div className="surface-slate rounded-xl p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-label={`Question ${roundIndex + 1} of 7`}>
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2 rounded-full transition-all ${
                        i === roundIndex
                          ? "w-7 bg-[#e2c588]"
                          : i < records.length
                            ? "w-2 bg-[#549678]"
                            : "w-2 bg-[#2d323d]"
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono text-xs tabular-nums text-[#a6a095]">
                  {roundIndex + 1} / 7
                </span>
              </div>

              <div className="text-right">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#8d877b]">
                  Running Total
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-[#efeae0]">
                  {runningScore.toLocaleString("en-IN")} pts
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded border border-[#e2c588]/22 bg-[#e2c588]/8 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#dec084]">
                <Ruler className="h-3 w-3" />
                {currentPrompt.category}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8d877b]">
                {currentPrompt.title}
              </span>
            </div>

            <h2 className="mt-3 font-serif text-2xl font-semibold leading-snug text-[#efeae0] sm:text-3xl">
              {currentPrompt.question}
            </h2>
          </div>

          {/* Interactive Caliper */}
          <VernierCaliper
            prompt={currentPrompt}
            value={guess}
            onChange={setGuess}
            revealed={Boolean(reveal)}
            actualValue={reveal?.actualValue}
          />

          {/* Submit or Reveal */}
          {!reveal ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={handleLockEstimate}
                className="metal-brass inline-flex items-center gap-2 rounded-lg px-7 py-3 text-sm font-semibold"
              >
                {submitting ? "Measuring…" : "Lock In Measurement"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div
              aria-live="polite"
              className="surface-slate flex flex-col gap-5 rounded-xl p-6 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#549678]/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9ad1b6]">
                    {reveal.tier}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#a6a095]">
                    {reveal.errorPct}% error
                    {reveal.direction === "exact"
                      ? " · Dead on"
                      : reveal.direction === "low"
                        ? " · Underestimate"
                        : " · Overestimate"}
                  </span>
                </div>
                <p className="font-serif text-xl font-semibold text-[#efeae0]">
                  Actual:{" "}
                  <span className="font-mono text-[#9ad1b6]">
                    {formatMetricValue(reveal.actualValue, currentPrompt.unitShort)}
                  </span>
                </p>
                <p className="max-w-xl text-xs leading-relaxed text-[#b9b2a4]">
                  {reveal.fact}
                </p>
                {reveal.community && reveal.community.totalPlays > 1 && (
                  <p className="font-mono text-[10px] text-[#8d877b]">
                    Community avg: {reveal.community.avgErrorPct}% error ·{" "}
                    {reveal.community.avgScore} pts across {reveal.community.totalPlays} plays
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end">
                <div className="text-right">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8d877b]">
                    Round Score
                  </p>
                  <p className="font-mono text-3xl font-semibold tabular-nums text-[#e2c588]">
                    +{reveal.score}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
                >
                  {roundIndex >= 6 ? "View 7-Question Scorecard" : "Next Question"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
