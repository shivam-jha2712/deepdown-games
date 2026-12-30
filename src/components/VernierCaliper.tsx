"use client";

import type { SizePrompt } from "@/data/types";
import {
  formatMetricValue,
  sliderToValue,
  valueToSlider,
} from "@/lib/size-engine";

interface VernierCaliperProps {
  prompt: SizePrompt;
  value: number;
  onChange: (nextVal: number) => void;
  revealed: boolean;
  actualValue?: number;
}

export function VernierCaliper({
  prompt,
  value,
  onChange,
  revealed,
  actualValue,
}: VernierCaliperProps) {
  const sliderPct = valueToSlider(prompt, value) * 100;
  const refPct = valueToSlider(prompt, prompt.referenceValue) * 100;
  const actualPct =
    revealed && typeof actualValue === "number"
      ? valueToSlider(prompt, actualValue) * 100
      : null;

  const refRatio = prompt.referenceValue > 0 ? value / prompt.referenceValue : 1;

  return (
    <div className="surface-slate rounded-xl p-5 sm:p-6">
      {/* Live readout & reference comparison */}
      <div className="flex flex-col gap-4 border-b border-[#e2c588]/12 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#a6a095]">
            Caliper Reading {prompt.useLogScale ? "· Log Scale" : "· Linear Scale"}
          </p>
          <p className="mt-1 font-mono text-4xl font-semibold tabular-nums tracking-tight text-[#e2c588]">
            {formatMetricValue(value, prompt.unitShort)}
          </p>
          <p className="mt-1 text-xs text-[#9c968a]">
            ≈{" "}
            <span className="font-mono text-[#efeae0]">
              {refRatio >= 10 ? refRatio.toFixed(0) : refRatio.toFixed(2)}×
            </span>{" "}
            {prompt.referenceLabel} ({formatMetricValue(prompt.referenceValue, prompt.unitShort)})
          </p>
        </div>

        <div className="flex flex-col gap-1 sm:items-end">
          <label
            htmlFor={`caliper-num-${prompt.id}`}
            className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#a6a095]"
          >
            Exact Entry ({prompt.unit})
          </label>
          <input
            id={`caliper-num-${prompt.id}`}
            type="number"
            inputMode="decimal"
            min={prompt.minScale}
            max={prompt.maxScale}
            step={prompt.step}
            disabled={revealed}
            value={Number.isFinite(value) ? value : ""}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed) && parsed > 0) {
                onChange(Math.min(prompt.maxScale, Math.max(prompt.minScale, parsed)));
              }
            }}
            className="surface-recessed w-40 rounded-md px-3 py-2 text-right font-mono text-sm font-semibold tabular-nums text-[#efeae0] placeholder:text-[#666] disabled:opacity-60"
          />
        </div>
      </div>

      {/* Machined steel caliper bar */}
      <div className="mt-7">
        <div className="relative pb-7 pt-7">
          {/* Reference anchor pin */}
          {refPct >= 2 && refPct <= 98 && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 flex flex-col items-center"
              style={{ left: `${refPct}%` }}
            >
              <span className="whitespace-nowrap rounded bg-[#1b2029] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#b6c2c9] border border-white/10">
                Ref: {formatMetricValue(prompt.referenceValue, prompt.unitShort)}
              </span>
              <span className="h-5 w-px bg-[#b6c2c9]/55" />
            </div>
          )}

          {/* Steel rail body */}
          <div className="metal-steel-bar relative h-12 rounded-md">
            {/* Graduated etched ticks */}
            {Array.from({ length: 41 }).map((_, i) => {
              const major = i % 10 === 0;
              const mid = i % 5 === 0;
              return (
                <span
                  key={i}
                  className="pointer-events-none absolute bottom-0 w-px bg-[#e6dfd2]"
                  style={{
                    left: `${(i / 40) * 100}%`,
                    height: major ? "52%" : mid ? "34%" : "18%",
                    opacity: major ? 0.65 : mid ? 0.35 : 0.18,
                  }}
                />
              );
            })}

            {/* Span highlight between min and guess */}
            <div
              className="pointer-events-none absolute inset-y-0 left-0 rounded-l-md bg-[#c49d56]/22 transition-all duration-150"
              style={{ width: `${sliderPct}%` }}
            />

            {/* Gap error highlight after reveal */}
            {actualPct !== null && (
              <div
                className="pointer-events-none absolute inset-y-1 bg-[#549678]/32 border-x border-[#73b896]/70"
                style={{
                  left: `${Math.min(sliderPct, actualPct)}%`,
                  width: `${Math.max(0.5, Math.abs(actualPct - sliderPct))}%`,
                }}
              />
            )}

            {/* Actual value pin on reveal */}
            {actualPct !== null && typeof actualValue === "number" && (
              <div
                className="pointer-events-none absolute -top-1 bottom-[-26px] z-20 -translate-x-1/2 flex flex-col items-center"
                style={{ left: `${actualPct}%` }}
              >
                <div className="h-[56px] w-[3px] rounded-full bg-[#6ab090] shadow-[0_0_8px_rgba(84,150,120,0.45)]" />
                <span className="mt-1 whitespace-nowrap rounded bg-[#182921] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#9fd4b9] border border-[#549678]/50">
                  True: {formatMetricValue(actualValue, prompt.unitShort)}
                </span>
              </div>
            )}

            {/* Accessible interactive range overlay */}
            <input
              type="range"
              aria-label={`Adjust estimate for ${prompt.title}`}
              min={0}
              max={1000}
              step={1}
              disabled={revealed}
              value={Math.round(valueToSlider(prompt, value) * 1000)}
              onChange={(e) => {
                const pct = Number(e.target.value) / 1000;
                onChange(sliderToValue(prompt, pct));
              }}
              className="caliper-range absolute inset-0 z-10 h-full w-full disabled:cursor-not-allowed disabled:opacity-70"
            />
          </div>

          {/* Min / Mid / Max tick legend */}
          <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-[#8d877b]">
            <span>{formatMetricValue(prompt.minScale, prompt.unitShort)}</span>
            <span>
              {formatMetricValue(sliderToValue(prompt, 0.5), prompt.unitShort)}
            </span>
            <span>{formatMetricValue(prompt.maxScale, prompt.unitShort)}</span>
          </div>
        </div>
      </div>

      {/* Grounded proportional comparison bars */}
      <div className="surface-recessed mt-2 space-y-2.5 rounded-lg p-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8d877b]">
          Proportional Benchmark
        </p>
        {[
          {
            label: prompt.referenceLabel,
            val: prompt.referenceValue,
            color: "bg-[#6c7580]",
          },
          {
            label: "Your Caliper",
            val: value,
            color: "bg-[#c49d56]",
          },
          ...(revealed && typeof actualValue === "number"
            ? [{ label: "Actual Value", val: actualValue, color: "bg-[#549678]" }]
            : []),
        ].map((bar) => {
          const maxBar = Math.max(
            prompt.referenceValue,
            value,
            revealed && typeof actualValue === "number" ? actualValue : 0,
            1,
          );
          const wPct = Math.max(3, (bar.val / maxBar) * 100);
          return (
            <div key={bar.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#c9c2b5]">{bar.label}</span>
                <span className="font-mono tabular-nums text-[#efeae0]">
                  {formatMetricValue(bar.val, prompt.unitShort)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-sm bg-black/50">
                <div
                  className={`h-full rounded-sm transition-all duration-300 ${bar.color}`}
                  style={{ width: `${wPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
