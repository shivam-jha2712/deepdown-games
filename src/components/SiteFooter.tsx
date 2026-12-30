import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[#e2c588]/12 bg-[#0a0c10]/90">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-serif text-base font-semibold text-[#efeae0]">
            DeepDown Studio
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-[#8d877b]">
            Zero signup. Zero ads. Your 7-question scorecards stay locally on your device,
            while anonymous answer counts calibrate rarity across India and International modes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#a6a095]">
          <Link href="/games/deep-cut" className="hover:text-[#e2c588]">
            Deep Cut
          </Link>
          <Link href="/games/size-estimator" className="hover:text-[#e2c588]">
            True Scale
          </Link>
          <Link href="/games/rival-duel" className="hover:text-[#e2c588]">
            Rival Duel
          </Link>
          <Link href="/scorecard" className="hover:text-[#e2c588]">
            Scorecards
          </Link>
          <Link href="/privacy" className="hover:text-[#e2c588]">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-[#e2c588]">
            Terms
          </Link>
        </div>
      </div>
    </footer>
  );
}
