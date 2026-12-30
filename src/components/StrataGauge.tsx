"use client";

interface StrataGaugeProps {
  depthMeters: number | null;
  tier?: string;
  rarityPct?: number;
  isAnimating?: boolean;
}

const BANDS = [
  { label: "Surface Shelf", meters: 0, pct: 0 },
  { label: "Twilight Ledge", meters: 250, pct: 25 },
  { label: "Basalt Trench", meters: 500, pct: 50 },
  { label: "Obsidian Rift", meters: 750, pct: 75 },
  { label: "Abyssal Rare", meters: 1000, pct: 100 },
];

export function StrataGauge({
  depthMeters,
  tier,
  rarityPct,
  isAnimating = false,
}: StrataGaugeProps) {
  const safeDepth = depthMeters === null ? 0 : Math.max(0, Math.min(1000, depthMeters));
  const markerPct = safeDepth / 10; // 0..100

  return (
    <aside
      aria-label="Calibrated rarity depth gauge"
      className="surface-slate flex flex-col rounded-xl p-5"
    >
      <div className="flex items-baseline justify-between border-b border-[#e2c588]/12 pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#a6a095]">
            Strata Gauge
          </p>
          <p className="mt-0.5 font-serif text-lg font-medium text-[#efeae0]">
            {depthMeters === null ? "Awaiting Dive" : tier ?? "Calibrated"}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#e2c588]">
            {depthMeters === null ? "—" : `${depthMeters}m`}
          </p>
          <p className="font-mono text-[10px] text-[#8d877b]">
            {depthMeters === null
              ? "0 – 1,000 m"
              : depthMeters === 0
                ? "Unmatched"
                : `${rarityPct?.toFixed(1) ?? "0.0"}% share`}
          </p>
        </div>
      </div>

      {/* Vertical calibrated column */}
      <div className="relative mt-5 flex flex-1 gap-4">
        <div className="surface-recessed relative h-[280px] w-14 overflow-hidden rounded-lg">
          {/* Geological depth gradient (subtle, filmic, no neon) */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, #323c42 0%, #242e35 28%, #182026 56%, #11161c 80%, #090b0f 100%)",
            }}
          />

          {/* Fill descent indicator */}
          <div
            className="absolute inset-x-0 top-0 transition-[height] duration-700 ease-out"
            style={{
              height: `${markerPct}%`,
              background:
                depthMeters === 0
                  ? "rgba(190, 83, 66, 0.25)"
                  : "linear-gradient(180deg, rgba(196,157,86,0.12) 0%, rgba(196,157,86,0.34) 100%)",
              borderBottom:
                depthMeters !== null && depthMeters > 0
                  ? "2px solid #e2c588"
                  : depthMeters === 0
                    ? "2px solid #be5342"
                    : "none",
            }}
          />

          {/* Tick marks */}
          {Array.from({ length: 21 }).map((_, i) => {
            const major = i % 5 === 0;
            return (
              <div
                key={i}
                className="pointer-events-none absolute right-0"
                style={{ top: `${i * 5}%` }}
              >
                <span
                  className={`block ${
                    major ? "h-[1.5px] w-4 bg-[#e2c588]/65" : "h-px w-2 bg-[#efeae0]/22"
                  }`}
                />
              </div>
            );
          })}

          {/* Weighted brass plumb bob */}
          {depthMeters !== null && (
            <div
              className={`absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 transition-[top] duration-700 ease-out ${
                isAnimating ? "scale-105" : "scale-100"
              }`}
              style={{ top: `${Math.max(4, Math.min(96, markerPct))}%` }}
            >
              <div className="metal-brass h-3.5 w-8 rounded-sm" />
            </div>
          )}
        </div>

        {/* Depth band labels */}
        <div className="relative h-[280px] flex-1">
          {BANDS.map((band) => {
            const reached = depthMeters !== null && safeDepth >= band.meters && depthMeters > 0;
            return (
              <div
                key={band.meters}
                className="absolute inset-x-0 -translate-y-1/2 flex items-center justify-between gap-2"
                style={{ top: `${Math.max(4, Math.min(96, band.pct))}%` }}
              >
                <span
                  className={`text-xs transition-colors ${
                    reached ? "font-medium text-[#e2c588]" : "text-[#8d877b]"
                  }`}
                >
                  {band.label}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[#6d685e]">
                  {band.meters}m
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-4 border-t border-[#e2c588]/10 pt-3 text-[11px] leading-relaxed text-[#8d877b]">
        Rarer valid picks descend deeper. Common mainstream picks stall near the shelf.
      </p>
    </aside>
  );
}
