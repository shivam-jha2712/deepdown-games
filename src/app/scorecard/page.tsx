import type { Metadata } from "next";
import { ScorecardArchiveClient } from "@/components/ScorecardArchiveClient";

export const metadata: Metadata = {
  title: "Local Scorecards",
  description:
    "View your saved 7-question scorecards across Deep Cut, True Scale, and Rival Duel stored locally on your device.",
};

export default function ScorecardPage() {
  return <ScorecardArchiveClient />;
}
