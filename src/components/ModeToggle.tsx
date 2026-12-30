"use client";

import type { GameMode } from "@/lib/games-registry";
import { playClick } from "@/lib/sound";

interface ModeToggleProps {
  value: GameMode;
  onChange: (mode: GameMode) => void;
  disabled?: boolean;
  label?: string;
}

export function ModeToggle({
  value,
  onChange,
  disabled = false,
  label = "Edition",
}: ModeToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="surface-recessed inline-flex items-center rounded-lg p-1"
    >
      {(
        [
          { id: "india", text: "India", tag: "IN" },
          { id: "international", text: "International", tag: "INTL" },
        ] as const
      ).map((opt) => {
        const selected = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => {
              if (!selected) {
                playClick();
                onChange(opt.id);
              }
            }}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-all disabled:opacity-50 ${
              selected
                ? "metal-brass"
                : "text-[#a6a095] hover:bg-white/5 hover:text-[#efeae0]"
            }`}
          >
            <span
              className={`font-mono text-[10px] ${
                selected ? "text-[#2c210e]" : "text-[#7a7468]"
              }`}
            >
              {opt.tag}
            </span>
            <span>{opt.text}</span>
          </button>
        );
      })}
    </div>
  );
}
