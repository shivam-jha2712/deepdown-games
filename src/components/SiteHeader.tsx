"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Volume2, VolumeX, Compass } from "lucide-react";
import { isSoundMuted, playClick, setSoundMuted } from "@/lib/sound";

const NAV_ITEMS = [
  { href: "/games/deep-cut", label: "Deep Cut" },
  { href: "/games/size-estimator", label: "True Scale" },
  { href: "/games/rival-duel", label: "Rival Duel" },
  { href: "/scorecard", label: "Scorecards" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playClick();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2c588]/12 bg-[#0d0f13]/82 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-md focus-visible:outline-offset-4"
        >
          <span className="metal-brass flex h-8 w-8 items-center justify-center rounded-md">
            <Compass className="h-4 w-4 text-[#16120a]" strokeWidth={2.2} />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-serif text-lg font-semibold tracking-tight text-[#efeae0] transition-colors group-hover:text-[#e2c588]">
              DeepDown
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#a6a095]">
              Game Studio
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 rounded-lg border border-[#e2c588]/10 bg-[#14171f]/80 p-1 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => playClick()}
                className={`rounded-md px-3 py-1.5 text-xs font-medium tracking-wide transition-colors ${
                  active
                    ? "bg-[#e2c588]/16 text-[#f0dfba] shadow-[inset_0_1px_0_rgba(255,241,210,0.18)]"
                    : "text-[#a6a095] hover:bg-[#ffffff]/5 hover:text-[#efeae0]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/scorecard"
            className="rounded-md border border-[#e2c588]/16 bg-[#14171f] px-2.5 py-1.5 text-xs font-medium text-[#d8d0c0] md:hidden"
          >
            Scorecards
          </Link>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? "Unmute instrument sound effects" : "Mute instrument sound effects"}
            aria-pressed={muted}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#e2c588]/16 bg-[#14171f] text-[#c7bfa8] transition-colors hover:border-[#e2c588]/40 hover:text-[#f0dfba]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
