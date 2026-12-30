"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Users, Trophy, Flame, Layers } from "lucide-react";
import { GAMES_REGISTRY, UPCOMING_SLOTS } from "@/lib/games-registry";
import { computeSummaryStats, getScorecards } from "@/lib/local-scorecard";

export function HubClient() {
  const [stats, setStats] = useState({
    totalRuns: 0,
    deepCutCount: 0,
    bestDeepCut: 0,
    sizeCount: 0,
    bestSize: 0,
    duelCount: 0,
    duelWins: 0,
    streak: 0,
  });

  useEffect(() => {
    setStats(computeSummaryStats(getScorecards()));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      {/* Grounded Photorealistic Hero */}
      <section className="surface-slate relative overflow-hidden rounded-2xl">
        <div className="relative min-h-[420px] sm:min-h-[470px]">
          <Image
            src="/images/hero-instrument.webp"
            alt="Brushed-brass bathymetric depth gauge resting flat on matte dark obsidian slate beside archival linen cards"
            fill
            priority
            sizes="(max-width: 1152px) 100vw, 1152px"
            className="object-cover object-right"
          />
          {/* Film-graded directional scrim for high contrast headline legibility */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0d0f13] via-[#0d0f13]/88 to-[#0d0f13]/25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0d0f13]/90 via-transparent to-transparent"
          />

          <div className="relative z-10 flex min-h-[420px] max-w-2xl flex-col justify-center px-6 py-12 sm:min-h-[470px] sm:px-12">
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#dec084]">
              Zero Signup · Instant Play · Local Scorecards
            </p>
            <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#f4eee2] sm:text-6xl">
              Answer what the crowd forgets.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#c6bfb2] sm:text-base">
              DeepDown is a studio of tactile guessing and precision games built around
              real instruments. Dive 7 questions deep in{" "}
              <span className="text-[#efeae0]">India</span> or{" "}
              <span className="text-[#efeae0]">International</span> mode, calibrate
              dimensions, or duel a friend head-to-head.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/games/deep-cut?mode=india"
                className="metal-brass inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold"
              >
                Play India Edition
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/games/deep-cut?mode=international"
                className="inline-flex items-center gap-2 rounded-lg border border-[#e2c588]/30 bg-[#14171f]/85 px-5 py-3 text-sm font-medium text-[#efeae0] backdrop-blur-sm transition-colors hover:border-[#e2c588]/60 hover:bg-[#1c202a]"
              >
                International Edition
              </Link>
              <Link
                href="/games/rival-duel"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#dec084] hover:underline"
              >
                <Users className="h-3.5 w-3.5" />
                Challenge a Friend
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Local Record Strip (appears once player finishes at least 1 run, or subtle prompt) */}
      <section aria-label="Local record summary" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Deep Cut Best",
            val: stats.bestDeepCut > 0 ? `${stats.bestDeepCut.toLocaleString("en-IN")} m` : "—",
            icon: Trophy,
          },
          {
            label: "True Scale Best",
            val: stats.bestSize > 0 ? `${stats.bestSize.toLocaleString("en-IN")} pts` : "—",
            icon: Layers,
          },
          {
            label: "Daily Streak",
            val: stats.streak > 0 ? `${stats.streak} ${stats.streak === 1 ? "day" : "days"}` : "0 days",
            icon: Flame,
          },
          {
            label: "Duel Wins",
            val: stats.duelCount > 0 ? `${stats.duelWins} / ${stats.duelCount}` : "—",
            icon: Users,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href="/scorecard"
              className="surface-slate flex items-center justify-between rounded-xl px-4 py-3.5 transition-colors hover:border-[#e2c588]/30"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9c968a]">
                  {item.label}
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#efeae0]">
                  {item.val}
                </p>
              </div>
              <Icon className="h-4 w-4 text-[#c49d56]/80" />
            </Link>
          );
        })}
      </section>

      {/* All Games in One Place */}
      <section className="mt-14" aria-labelledby="collection-heading">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
              The Game Table
            </p>
            <h2
              id="collection-heading"
              className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#efeae0]"
            >
              Three instruments, one studio.
            </h2>
          </div>
          <Link
            href="/scorecard"
            className="text-xs font-medium text-[#dec084] underline-offset-4 hover:underline"
          >
            Open Local Scorecards ({stats.totalRuns}) →
          </Link>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {GAMES_REGISTRY.map((game) => (
            <article
              key={game.id}
              className="surface-slate group flex flex-col overflow-hidden rounded-xl transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#e2c588]/12">
                <Image
                  src={game.image}
                  alt={game.imageAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 360px"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0d0f13]/75 via-transparent to-transparent"
                />
                <span className="absolute left-3.5 top-3.5 rounded border border-[#e2c588]/30 bg-[#0d0f13]/78 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#e2c588] backdrop-blur-sm">
                  {game.badge}
                </span>
                <span className="absolute bottom-3 left-3.5 font-mono text-[10px] tracking-wider text-[#dcd4c4]">
                  {game.accentLabel}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-serif text-2xl font-semibold text-[#efeae0]">
                  {game.title}
                </h3>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9c968a]">
                  {game.subtitle}
                </p>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-[#bab3a6]">
                  {game.description}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#e2c588]/10 pt-4">
                  <Link
                    href={game.id === "rival-duel" ? game.route : `${game.route}?mode=india`}
                    className="metal-brass inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold"
                  >
                    {game.id === "rival-duel" ? "Start a Duel" : "Play India"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {game.id !== "rival-duel" && (
                    <Link
                      href={`${game.route}?mode=international`}
                      className="rounded-md border border-[#e2c588]/22 px-3 py-2 text-xs font-medium text-[#d8d0c0] transition-colors hover:border-[#e2c588]/50 hover:text-[#f5ebd6]"
                    >
                      International
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Expandable Shelf Preview */}
      <section className="mt-14" aria-label="Future game slots">
        <div className="rule-brass mb-8" />
        <div className="grid gap-4 sm:grid-cols-2">
          {UPCOMING_SLOTS.map((slot) => (
            <div
              key={slot.title}
              className="surface-recessed flex items-center justify-between gap-4 rounded-xl px-5 py-4"
            >
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#8d877b]">
                  {slot.tag}
                </p>
                <p className="mt-0.5 font-serif text-lg text-[#cfc8b8]">
                  {slot.title}
                </p>
                <p className="mt-0.5 text-xs text-[#7d776c]">{slot.note}</p>
              </div>
              <span className="shrink-0 rounded border border-white/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-[#7d776c]">
                Expanding Soon
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
