import { NextResponse } from "next/server";
import { calculateDepthScore, getDeepCutPromptById } from "@/lib/deep-cut-engine";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const promptId = searchParams.get("promptId")?.trim() || "";
  const prompt = getDeepCutPromptById(promptId);

  if (!prompt) {
    return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  }

  const liveCounts: Record<string, number> = {};
  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("prompt_answer_counts")
        .select("canonical_answer, submissions_count")
        .eq("prompt_id", prompt.id);
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          liveCounts[row.canonical_answer] = Number(row.submissions_count) || 0;
        }
      }
    } catch {
      // fallback to prior weights
    }
  }

  const preview = calculateDepthScore(prompt, "", liveCounts);
  const totalSubmissions = Object.values(liveCounts).reduce((a, b) => a + b, 0);

  return NextResponse.json({
    promptId: prompt.id,
    totalSubmissions,
    crowdTop3: preview.crowdTop3,
    deepestGems: preview.deepestGems,
  });
}
