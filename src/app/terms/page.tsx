import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Terms of use for playing DeepDown games and creating friend duel rooms.",
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
        House Rules
      </p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-[#efeae0]">
        Terms of Use
      </h1>
      <p className="mt-2 text-xs text-[#8d877b]">Last updated: December 30, 2026</p>

      <div className="surface-slate mt-8 space-y-6 rounded-xl p-6 text-sm leading-relaxed text-[#cac3b6] sm:p-8">
        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            1. Fair Play
          </h2>
          <p className="mt-2">
            DeepDown is designed for friendly competition and curiosity. Automated scraping,
            abusive room creation, score-spoofing attempts, or offensive nicknames in duel rooms
            are prohibited and may be rate-limited or discarded.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            2. Curated Data & Accuracy
          </h2>
          <p className="mt-2">
            Answer banks, rarity weights, and real-world measurements are curated for enjoyable
            gameplay and approximate factual accuracy. Some categories evolve over time and
            obscure answers may not always be recognized.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            3. Availability
          </h2>
          <p className="mt-2">
            The service is provided &ldquo;as is&rdquo; without warranties of uninterrupted uptime.
            Solo local scorecards remain accessible in your browser independently of multiplayer
            room expiration (7 days).
          </p>
        </section>

        <p className="rounded-md border border-[#e2c588]/20 bg-[#0e1116] px-4 py-3 text-xs text-[#a6a095]">
          Notice: Standard template terms provided for informational use; seek qualified legal
          review if operating DeepDown commercially.
        </p>
      </div>
    </article>
  );
}
