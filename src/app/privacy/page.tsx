import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How DeepDown handles zero-signup gameplay, local scorecards, anonymous aggregate stats, and temporary duel rooms.",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
        Transparency Ledger
      </p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-[#efeae0]">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-[#8d877b]">Last updated: December 30, 2026</p>

      <div className="surface-slate mt-8 space-y-6 rounded-xl p-6 text-sm leading-relaxed text-[#cac3b6] sm:p-8">
        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            1. Zero Accounts, Zero Signups
          </h2>
          <p className="mt-2">
            DeepDown does not require registration, email addresses, passwords, phone numbers,
            or social logins. We do not sell personal data or run third-party advertising trackers.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            2. Local Browser Storage
          </h2>
          <p className="mt-2">
            Your completed 7-question scorecards, daily streak, sound mute setting, and active
            duel room session tokens are stored strictly in your browser&apos;s{" "}
            <code className="font-mono text-xs text-[#e2c588]">localStorage</code>. You can
            delete all locally stored data at any time from the{" "}
            <Link href="/scorecard" className="text-[#dec084] underline">
              Scorecards page
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            3. Anonymous Server Data (Supabase)
          </h2>
          <p className="mt-2">
            To calibrate rarity scores in Deep Cut and community averages in True Scale, our
            server increments anonymous aggregate counters per prompt (without IP addresses or
            identities attached to the counter rows). When you create or join a Rival Duel room,
            we store the room code, chosen display nickname, hashed session token (SHA-256), and
            round submissions. Duel rooms are configured to expire after 7 days.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-[#efeae0]">
            4. Operational Metrics
          </h2>
          <p className="mt-2">
            Server API routes emit low-cardinality operational metrics (such as game mode,
            submission outcome, and API duration) to keep the service reliable. No personal
            identifiers or raw typed trivia answers are attached to metric tags.
          </p>
        </section>

        <p className="rounded-md border border-[#e2c588]/20 bg-[#0e1116] px-4 py-3 text-xs text-[#a6a095]">
          Notice: This policy describes the technical behavior of the DeepDown web application
          and is provided as a standard informational summary rather than formal legal counsel.
        </p>
      </div>
    </article>
  );
}
