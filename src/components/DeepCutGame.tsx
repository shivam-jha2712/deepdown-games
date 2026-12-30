"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Shuffle,
  Calendar,
  Lightbulb,
  Users,
  SkipForward,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { DeepCutPrompt } from "@/data/types";
import type { GameMode } from "@/lib/games-registry";
import {
  calculateDepthScore,
  getTodayKey,
  selectDeepCutDeck,
  type DeepCutScoreResult,
} from "@/lib/deep-cut-engine";
import {
  getOverallRank,
  saveScorecard,
  type DeepCutRoundRecord,
  type LocalScorecard,
} from "@/lib/local-scorecard";
import { ModeToggle } from "./ModeToggle";
import { StrataGauge } from "./StrataGauge";
import { ScorecardSheet } from "./ScorecardSheet";
import { playClick, playRevealChime } from "@/lib/sound";

const ROUND_SECONDS = 30;

interface DeepCutGameProps {
  initialMode?: GameMode;
}

export function DeepCutGame({ initialMode = "india" }: DeepCutGameProps) {
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [deckType, setDeckType] = useState<"daily" | "shuffle">("daily");
  const [deck, setDeck] = useState<DeepCutPrompt[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [input, setInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [reveal, setReveal] = useState<DeepCutScoreResult | null>(null);
  const [records, setRecords] = useState<DeepCutRoundRecord[]>([]);
  const [completedCard, setCompletedCard] = useState<LocalScorecard | null>(null);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [challengeUrl, setChallengeUrl] = useState<string | null>(null);
  const [showGems, setShowGems] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const submittedRoundRef = useRef<boolean>(false);

  const startNewRun = useCallback((nextMode: GameMode, nextDeckType: "daily" | "shuffle") => {
    const prompts = selectDeepCutDeck(
      nextMode,
      nextDeckType,
      nextDeckType === "shuffle" ? `sh-${Date.now()}-${Math.random()}` : undefined,
    );
    setMode(nextMode);
    setDeckType(nextDeckType);
    setDeck(prompts);
    setRoundIndex(0);
    setInput("");
    setShowHint(false);
    setSecondsLeft(ROUND_SECONDS);
    setReveal(null);
    setRecords([]);
    setCompletedCard(null);
    setChallengeUrl(null);
    setShowGems(false);
    submittedRoundRef.current = false;
  }, []);

  useEffect(() => {
    startNewRun(initialMode, "daily");
  }, [initialMode, startNewRun]);

  useEffect(() => {
    if (!reveal && !completedCard && deck.length > 0) {
      inputRef.current?.focus();
    }
  }, [roundIndex, reveal, completedCard, deck.length]);

  const currentPrompt = deck[roundIndex];

  const submitRound = useCallback(
    async (rawAnswer: string, timedOut = false) => {
      if (!currentPrompt || submittedRoundRef.current || submitting) return;
      submittedRoundRef.current = true;
      setSubmitting(true);

      let result: DeepCutScoreResult;
      try {
        const res = await fetch("/api/deep-cut/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            promptId: currentPrompt.id,
            rawAnswer,
          }),
        });
        if (res.ok) {
          result = (await res.json()) as DeepCutScoreResult;
        } else {
          result = calculateDepthScore(currentPrompt, rawAnswer);
        }
      } catch {
        result = calculateDepthScore(currentPrompt, rawAnswer);
      }

      setReveal(result);
      setSubmitting(false);
      playRevealChime(result.depthMeters / 1000);

      const roundRec: DeepCutRoundRecord = {
        roundIndex,
        promptId: currentPrompt.id,
        category: currentPrompt.category,
        prompt: currentPrompt.prompt,
        rawInput: rawAnswer.trim(),
        canonical: result.canonical,
        depthMeters: result.depthMeters,
        rarityPct: result.rarityPct,
        tier: result.tier,
        timedOut,
      };
      setRecords((prev) => [...prev, roundRec]);
    },
    [currentPrompt, roundIndex, submitting],
  );

  // Countdown chronometer
  useEffect(() => {
    if (!currentPrompt || reveal || completedCard) return;
    if (secondsLeft <= 0) {
      void submitRound(input, true);
      return;
    }
    const id = window.setTimeout(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [secondsLeft, currentPrompt, reveal, completedCard, input, submitRound]);

  const handleNext = () => {
    playClick();
    if (roundIndex >= 6) {
      const total = records.reduce((acc, r) => acc + r.depthMeters, 0);
      const card: LocalScorecard = {
        id: `dc-${Date.now()}`,
        gameType: "deep-cut",
        mode,
        deckType,
        dateKey: getTodayKey(),
        completedAt: new Date().toISOString(),
        totalScore: total,
        maxScore: 7000,
        rankLabel: getOverallRank(total, "deep-cut"),
        deepCutRounds: records,
      };
      saveScorecard(card);
      setCompletedCard(card);
      return;
    }

    setRoundIndex((i) => i + 1);
    setInput("");
    setShowHint(false);
    setReveal(null);
    setShowGems(false);
    setSecondsLeft(ROUND_SECONDS);
    submittedRoundRef.current = false;
  };

  const handleChallengeFriend = async () => {
    if (!deck.length) return;
    setCreatingChallenge(true);
    try {
      const res = await fetch("/api/duel/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameType: "deep-cut",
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

  const runningDepth = records.reduce((sum, r) => sum + r.depthMeters, 0);
  const timerPct = (secondsLeft / ROUND_SECONDS) * 100;
  const circumference = 2 * Math.PI * 19;
  const strokeOffset = circumference * (1 - timerPct / 100);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Top Game Controls Bar */}
      <div className="mb-8 flex flex-col gap-4 border-b border-[#e2c588]/12 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
            DeepDown Flagship · 7 Questions
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#efeae0] sm:text-4xl">
            Deep Cut
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ModeToggle
            value={mode}
            onChange={(nextMode) => startNewRun(nextMode, deckType)}
            label="Deep Cut edition"
          />

          <div className="surface-recessed inline-flex rounded-lg p-1">
            <button
              type="button"
              onClick={() => {
                playClick();
                startNewRun(mode, "daily");
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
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
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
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
            href={`/games/rival-duel?game=deep-cut&mode=${mode}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2c588]/22 bg-[#14171f] px-3 py-2 text-xs font-medium text-[#e2d9c5] hover:border-[#e2c588]/50 hover:text-[#f5ebd6]"
          >
            <Users className="h-3.5 w-3.5 text-[#c49d56]" />
            Duel a Friend
          </Link>
        </div>
      </div>

      {/* End-of-Run Local Scorecard */}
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
          Calibrating depth deck…
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
          {/* Active Prompt Stage */}
          <div className="surface-slate flex flex-col rounded-xl p-6 sm:p-8">
            {/* Progress Pips & Chronometer */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-label={`Question ${roundIndex + 1} of 7`}>
                  {Array.from({ length: 7 }).map((_, i) => {
                    const done = i < records.length;
                    const active = i === roundIndex;
                    return (
                      <span
                        key={i}
                        className={`h-2 rounded-full transition-all ${
                          active
                            ? "w-7 bg-[#e2c588]"
                            : done
                              ? records[i]?.depthMeters > 0
                                ? "w-2 bg-[#549678]"
                                : "w-2 bg-[#be5342]"
                              : "w-2 bg-[#2d323d]"
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono text-xs tabular-nums text-[#a6a095]">
                  {roundIndex + 1} / 7
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#8d877b]">
                    Cumulative
                  </p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#efeae0]">
                    {runningDepth.toLocaleString("en-IN")} m
                  </p>
                </div>

                {/* Brass Circular Chronometer */}
                <div
                  className="relative flex h-12 w-12 items-center justify-center"
                  aria-live="polite"
                  aria-label={`${secondsLeft} seconds remaining`}
                >
                  <svg className="h-12 w-12 -rotate-90" viewBox="0 0 46 46">
                    <circle
                      cx="23"
                      cy="23"
                      r="19"
                      fill="none"
                      stroke="rgba(226,197,136,0.12)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="23"
                      cy="23"
                      r="19"
                      fill="none"
                      stroke={secondsLeft <= 7 ? "#be5342" : "#c49d56"}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeOffset}
                      className="transition-[stroke-dashoffset] duration-1000 linear"
                    />
                  </svg>
                  <span
                    className={`absolute font-mono text-xs font-semibold tabular-nums ${
                      secondsLeft <= 7 ? "text-[#e07e6e]" : "text-[#efeae0]"
                    }`}
                  >
                    {secondsLeft}
                  </span>
                </div>
              </div>
            </div>

            {/* Question Body */}
            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-[#e2c588]/22 bg-[#e2c588]/8 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#dec084]">
                  {currentPrompt.category}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8d877b]">
                  {mode === "india" ? "India Edition" : "International Edition"}
                </span>
              </div>

              <h2 className="mt-4 font-serif text-2xl font-semibold leading-snug tracking-tight text-[#efeae0] sm:text-3xl">
                {currentPrompt.prompt}
              </h2>

              <div className="mt-3 flex items-center gap-2">
                {!showHint && !reveal ? (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setShowHint(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#a6a095] transition-colors hover:text-[#e2c588]"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    Show strategy hint
                  </button>
                ) : (
                  <p className="text-xs leading-relaxed text-[#a6a095]">
                    <span className="font-medium text-[#d8bd84]">Hint:</span>{" "}
                    {currentPrompt.hint}
                  </p>
                )}
              </div>
            </div>

            {/* Input Form (Hidden once revealed) */}
            {!reveal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitRound(input, false);
                }}
                className="mt-8 space-y-4"
              >
                <div>
                  <label htmlFor="deep-cut-answer" className="sr-only">
                    Type your answer
                  </label>
                  <input
                    ref={inputRef}
                    id="deep-cut-answer"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={100}
                    disabled={submitting}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type the rarest correct answer you know…"
                    className="surface-recessed w-full rounded-lg px-4 py-4 text-base text-[#efeae0] placeholder:text-[#6f695f] focus:border-[#e2c588]/60 sm:text-lg"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitRound("", false)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#e2c588]/16 px-3 py-2 text-xs font-medium text-[#9c968a] hover:border-[#e2c588]/32 hover:text-[#efeae0]"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Skip (0m)
                  </button>

                  <button
                    type="submit"
                    disabled={submitting || !input.trim()}
                    className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
                  >
                    {submitting ? "Sounding Depth…" : "Lock In Dive"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-[#7c766b]">
                  <Clock className="h-3 w-3" />
                  Press Enter to submit. Close typos and common aliases are accepted.
                </p>
              </form>
            ) : (
              /* Round Reveal Panel */
              <div
                aria-live="polite"
                className="mt-8 space-y-5 border-t border-[#e2c588]/14 pt-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    {reveal.matched ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#6ab090]" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#d16d5c]" />
                    )}
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]">
                        {reveal.matched
                          ? reveal.matchType === "fuzzy"
                            ? "Accepted (Spelling Corrected)"
                            : "Verified Match"
                          : "Uncharted Entry"}
                      </p>
                      <h3 className="mt-0.5 font-serif text-2xl font-semibold text-[#efeae0]">
                        {reveal.canonical ?? (input.trim() || "Skipped / Timed Out")}
                      </h3>
                      {reveal.trivia && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[#bfb8aa]">
                          {reveal.trivia}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="surface-recessed shrink-0 rounded-lg px-4 py-2.5 text-left sm:text-right">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#a6a095]">
                      {reveal.tier}
                    </p>
                    <p
                      className={`font-mono text-2xl font-semibold tabular-nums ${
                        reveal.depthMeters > 0 ? "text-[#e2c588]" : "text-[#d16d5c]"
                      }`}
                    >
                      +{reveal.depthMeters}m
                    </p>
                  </div>
                </div>

                {/* Crowd vs Rare Insight */}
                <div className="surface-recessed rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 border-b border-white/6 pb-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]">
                      {showGems ? "Deepest Rare Gems" : "Most Common Surface Picks"}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setShowGems((s) => !s);
                      }}
                      className="font-mono text-[10px] uppercase tracking-wider text-[#dec084] hover:underline"
                    >
                      {showGems ? "Show Surface" : "Show Deep Gems"}
                    </button>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {(showGems ? reveal.deepestGems : reveal.crowdTop3).map((item) => (
                      <div
                        key={item.canonical}
                        className="rounded border border-white/6 bg-[#14171f] px-3 py-2"
                      >
                        <p className="truncate text-xs font-medium text-[#efeae0]">
                          {item.canonical}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[#9c968a]">
                          {item.depthMeters}m · {item.sharePct.toFixed(1)}%
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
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

          {/* Side Calibrated Depth Gauge */}
          <StrataGauge
            depthMeters={reveal ? reveal.depthMeters : null}
            tier={reveal?.tier}
            rarityPct={reveal?.rarityPct}
            isAnimating={Boolean(reveal)}
          />
        </div>
      )}
    </div>
  );
}
