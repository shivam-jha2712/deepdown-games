"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Copy,
  Check,
  RotateCcw,
  Users,
  ArrowLeftRight,
  ScrollText,
} from "lucide-react";
import type { LocalScorecard } from "@/lib/local-scorecard";
import { formatMetricValue } from "@/lib/size-engine";
import { playClick } from "@/lib/sound";

interface ScorecardSheetProps {
  card: LocalScorecard;
  onPlayAgain: () => void;
  onSwitchMode: () => void;
  onChallengeFriend?: () => void;
  creatingChallenge?: boolean;
  challengeUrl?: string | null;
}

export function ScorecardSheet({
  card,
  onPlayAgain,
  onSwitchMode,
  onChallengeFriend,
  creatingChallenge = false,
  challengeUrl = null,
}: ScorecardSheetProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const isDeepCut = card.gameType === "deep-cut";
  const pct = Math.round((card.totalScore / card.maxScore) * 100);

  const buildShareText = () => {
    const modeLabel = card.mode === "india" ? "India" : "International";
    if (isDeepCut && card.deepCutRounds) {
      const bars = card.deepCutRounds
        .map((r) => {
          const blocks = Math.round((r.depthMeters / 1000) * 5);
          return `${"█".repeat(blocks)}${"░".repeat(5 - blocks)} ${r.depthMeters}m`;
        })
        .join("\n");
      return `DeepDown · Deep Cut (${modeLabel})\nDepth: ${card.totalScore.toLocaleString("en-IN")} / 7,000 m\nRank: ${card.rankLabel}\n\n${bars}`;
    }
    if (card.sizeRounds) {
      const rows = card.sizeRounds
        .map((r) => `R${r.roundIndex + 1}: ${r.score} pts (${r.errorPct}% off)`)
        .join("\n");
      return `DeepDown · True Scale (${modeLabel})\nScore: ${card.totalScore.toLocaleString("en-IN")} / 7,000 pts\nRank: ${card.rankLabel}\n\n${rows}`;
    }
    return `DeepDown · ${card.totalScore} / ${card.maxScore}`;
  };

  const handleCopySummary = async () => {
    playClick();
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyInvite = async () => {
    if (!challengeUrl) return;
    playClick();
    try {
      await navigator.clipboard.writeText(challengeUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <section
      aria-label="7-Question Local Scorecard"
      className="surface-cardstock mx-auto max-w-3xl rounded-xl p-6 sm:p-8"
    >
      {/* Archival Header */}
      <div className="flex flex-col gap-4 border-b border-[#7e6029]/28 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#7e6029]">
            Official 7-Round Ledger · Saved Locally
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-[#17191f] sm:text-4xl">
            {isDeepCut ? "Deep Cut Scorecard" : "True Scale Scorecard"}
          </h2>
          <p className="mt-1 text-xs font-medium text-[#524d43]">
            {card.mode === "india" ? "India Edition" : "International Edition"} ·{" "}
            {card.deckType === "daily" ? `Daily Deck (${card.dateKey})` : "Shuffle Deck"}
          </p>
        </div>

        <div className="rounded-lg border border-[#7e6029]/30 bg-[#e6dcc6]/70 px-4 py-3 text-left sm:text-right">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6d5935]">
            Total {isDeepCut ? "Depth" : "Precision"}
          </p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-[#17191f]">
            {card.totalScore.toLocaleString("en-IN")}
            <span className="ml-1 text-sm font-normal text-[#625949]">
              / 7,000 {isDeepCut ? "m" : "pts"}
            </span>
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#7e5b20]">
            {card.rankLabel} ({pct}%)
          </p>
        </div>
      </div>

      {/* Round-by-round archival table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#7e6029]/24 font-mono text-[10px] uppercase tracking-[0.18em] text-[#695e4c]">
              <th className="py-2 pr-3">#</th>
              <th className="py-2 pr-3">Prompt</th>
              <th className="py-2 pr-3">Your Entry</th>
              <th className="py-2 pr-3 text-right">
                {isDeepCut ? "Rarity" : "Error"}
              </th>
              <th className="py-2 text-right">{isDeepCut ? "Depth" : "Points"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#7e6029]/15">
            {isDeepCut &&
              card.deepCutRounds?.map((r) => (
                <tr key={r.roundIndex} className="align-top">
                  <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#6d6250]">
                    {String(r.roundIndex + 1).padStart(2, "0")}
                  </td>
                  <td className="py-3 pr-3">
                    <p className="text-xs font-semibold text-[#17191f]">{r.prompt}</p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#6e6454]">
                      {r.category}
                    </p>
                  </td>
                  <td className="py-3 pr-3">
                    <p
                      className={`text-xs font-semibold ${
                        r.depthMeters > 0 ? "text-[#264b3b]" : "text-[#92362a]"
                      }`}
                    >
                      {r.canonical ?? (r.timedOut ? "Timed out" : r.rawInput || "Skipped")}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#695e4c]">{r.tier}</p>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-xs tabular-nums text-[#494338]">
                    {r.depthMeters > 0 ? `${r.rarityPct.toFixed(1)}%` : "—"}
                  </td>
                  <td className="py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#17191f]">
                    {r.depthMeters}m
                  </td>
                </tr>
              ))}

            {!isDeepCut &&
              card.sizeRounds?.map((r) => (
                <tr key={r.roundIndex} className="align-top">
                  <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#6d6250]">
                    {String(r.roundIndex + 1).padStart(2, "0")}
                  </td>
                  <td className="py-3 pr-3">
                    <p className="text-xs font-semibold text-[#17191f]">{r.title}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#6e6454]">
                      True: {formatMetricValue(r.actualValue, r.unitShort)}
                    </p>
                  </td>
                  <td className="py-3 pr-3">
                    <p className="font-mono text-xs font-semibold text-[#17191f]">
                      {formatMetricValue(r.guess, r.unitShort)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#695e4c]">{r.tier}</p>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-xs tabular-nums text-[#494338]">
                    {r.errorPct}%
                  </td>
                  <td className="py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#17191f]">
                    {r.score}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Friend challenge invite link box */}
      {challengeUrl && (
        <div className="mt-5 flex flex-col gap-2 rounded-lg border border-[#7e6029]/35 bg-[#e6dcc6] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6d501d]">
              Friend Duel Link Ready
            </p>
            <p className="truncate font-mono text-xs text-[#221f1a]">{challengeUrl}</p>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#17191f] px-3 py-1.5 text-xs font-semibold text-[#efe9dc] hover:bg-[#2a2e38]"
          >
            {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedInvite ? "Copied" : "Copy Link"}
          </button>
        </div>
      )}

      {/* Actions */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#7e6029]/24 pt-5">
        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#17191f] px-4 py-2 text-xs font-semibold text-[#efe9dc] transition-colors hover:bg-[#262a34]"
        >
          {copiedSummary ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedSummary ? "Copied Card" : "Copy Scorecard"}
        </button>

        {onChallengeFriend && (
          <button
            type="button"
            disabled={creatingChallenge}
            onClick={() => {
              playClick();
              onChallengeFriend();
            }}
            className="metal-brass inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
          >
            <Users className="h-3.5 w-3.5" />
            {creatingChallenge ? "Creating Room…" : "Challenge a Friend"}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            playClick();
            onPlayAgain();
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#7e6029]/45 bg-transparent px-3.5 py-2 text-xs font-semibold text-[#2e2920] hover:bg-[#7e6029]/10"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Fresh 7
        </button>

        <button
          type="button"
          onClick={() => {
            playClick();
            onSwitchMode();
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#7e6029]/35 bg-transparent px-3.5 py-2 text-xs font-semibold text-[#473f33] hover:bg-[#7e6029]/10"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Switch to {card.mode === "india" ? "International" : "India"}
        </button>

        <Link
          href="/scorecard"
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#6e521f] underline-offset-4 hover:underline"
        >
          <ScrollText className="h-3.5 w-3.5" />
          All Local Scorecards
        </Link>
      </div>
    </section>
  );
}
