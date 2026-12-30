"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Trash2, ChevronDown, ChevronUp, ArrowRight } from "lucide-react";
import {
  clearAllLocalData,
  computeSummaryStats,
  getScorecards,
  type LocalScorecard,
} from "@/lib/local-scorecard";
import { formatMetricValue } from "@/lib/size-engine";
import { playClick } from "@/lib/sound";

type Filter = "all" | "deep-cut" | "size-estimator" | "rival-duel";

export function ScorecardArchiveClient() {
  const [cards, setCards] = useState<LocalScorecard[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setCards(getScorecards());
  }, []);

  const stats = computeSummaryStats(cards);
  const filtered =
    filter === "all" ? cards : cards.filter((c) => c.gameType === filter);

  const handleClear = () => {
    playClick();
    clearAllLocalData();
    setCards([]);
    setConfirmClear(false);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-4 border-b border-[#e2c588]/12 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
            Stored Locally On This Device
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#efeae0] sm:text-4xl">
            Scorecard Archive
          </h1>
        </div>

        {cards.length > 0 && (
          <div>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#be5342]/35 px-3 py-1.5 text-xs font-medium text-[#e09386] hover:bg-[#be5342]/12"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Local Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-md bg-[#be5342] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Confirm Delete All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-[#b8b1a3]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary metrics */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total 7-Round Runs", val: String(stats.totalRuns) },
          {
            label: "Best Deep Cut",
            val: stats.bestDeepCut > 0 ? `${stats.bestDeepCut.toLocaleString("en-IN")} m` : "—",
          },
          {
            label: "Best True Scale",
            val: stats.bestSize > 0 ? `${stats.bestSize.toLocaleString("en-IN")} pts` : "—",
          },
          {
            label: "Daily Streak",
            val: `${stats.streak} ${stats.streak === 1 ? "day" : "days"}`,
          },
        ].map((item) => (
          <div key={item.label} className="surface-slate rounded-xl p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9c968a]">
              {item.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#e2c588]">
              {item.val}
            </p>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="mt-8 flex flex-wrap items-center gap-2">
        {(
          [
            { id: "all", label: `All (${cards.length})` },
            { id: "deep-cut", label: `Deep Cut (${stats.deepCutCount})` },
            { id: "size-estimator", label: `True Scale (${stats.sizeCount})` },
            { id: "rival-duel", label: `Rival Duel (${stats.duelCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              playClick();
              setFilter(tab.id);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.id
                ? "metal-brass"
                : "border border-[#e2c588]/16 bg-[#14171f] text-[#a6a095] hover:text-[#efeae0]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Cards List */}
      {filtered.length === 0 ? (
        <div className="surface-slate mt-6 rounded-xl p-10 text-center">
          <p className="font-serif text-xl text-[#efeae0]">
            No scorecards saved in this category yet.
          </p>
          <p className="mt-2 text-xs text-[#9c968a]">
            Finish any 7-question run and your archival ledger automatically saves right here — zero signup required.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/games/deep-cut"
              className="metal-brass inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-semibold"
            >
              Play Deep Cut
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/games/size-estimator"
              className="rounded-lg border border-[#e2c588]/25 px-5 py-2.5 text-xs font-medium text-[#efeae0]"
            >
              Play True Scale
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {filtered.map((card) => {
            const open = expandedId === card.id;
            const title =
              card.gameType === "deep-cut"
                ? "Deep Cut"
                : card.gameType === "size-estimator"
                  ? "True Scale"
                  : `Rival Duel (${card.subGame === "size-estimator" ? "True Scale" : "Deep Cut"})`;
            return (
              <article
                key={card.id}
                className="surface-cardstock overflow-hidden rounded-xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setExpandedId(open ? null : card.id);
                  }}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7e6029]">
                      {card.mode === "india" ? "India" : "International"} ·{" "}
                      {card.dateKey} · {card.rankLabel}
                    </p>
                    <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#17191f]">
                      {title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-mono text-2xl font-semibold tabular-nums text-[#17191f]">
                        {card.totalScore.toLocaleString("en-IN")}
                        <span className="ml-1 text-xs font-normal text-[#625949]">
                          {card.gameType === "deep-cut" ? "m" : "pts"}
                        </span>
                      </p>
                      <p className="font-mono text-[10px] text-[#6d6250]">
                        / 7,000
                      </p>
                    </div>
                    {open ? (
                      <ChevronUp className="h-4 w-4 text-[#5e523d]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#5e523d]" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="border-t border-[#7e6029]/22 px-5 py-4">
                    {card.deepCutRounds && (
                      <div className="space-y-1.5 text-xs">
                        {card.deepCutRounds.map((r) => (
                          <div
                            key={r.roundIndex}
                            className="flex items-center justify-between gap-3 border-b border-[#7e6029]/12 pb-1.5"
                          >
                            <span className="truncate text-[#2d2820]">
                              {r.roundIndex + 1}. {r.prompt}
                            </span>
                            <span className="shrink-0 font-mono text-[#17191f]">
                              {r.canonical ?? "Miss"} · {r.depthMeters}m
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {card.sizeRounds && (
                      <div className="space-y-1.5 text-xs">
                        {card.sizeRounds.map((r) => (
                          <div
                            key={r.roundIndex}
                            className="flex items-center justify-between gap-3 border-b border-[#7e6029]/12 pb-1.5"
                          >
                            <span className="truncate text-[#2d2820]">
                              {r.roundIndex + 1}. {r.title}
                            </span>
                            <span className="shrink-0 font-mono text-[#17191f]">
                              {formatMetricValue(r.guess, r.unitShort)} ({r.errorPct}% off) · {r.score} pts
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {card.duelMeta && (
                      <div className="space-y-2 text-xs">
                        <p className="font-semibold text-[#17191f]">
                          {card.duelMeta.player1Name}: {card.duelMeta.player1Total} vs{" "}
                          {card.duelMeta.player2Name}: {card.duelMeta.player2Total}
                        </p>
                        {card.duelMeta.rounds.map((r) => (
                          <div
                            key={r.roundIndex}
                            className="flex items-center justify-between gap-3 border-b border-[#7e6029]/12 pb-1.5"
                          >
                            <span className="truncate text-[#2d2820]">
                              {r.roundIndex + 1}. {r.promptLabel}
                            </span>
                            <span className="shrink-0 font-mono text-[#17191f]">
                              {r.player1Score} – {r.player2Score}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
