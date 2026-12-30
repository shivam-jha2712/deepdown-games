import { NextResponse } from "next/server";
import { z } from "zod";
import { metric } from "@vercel/functions";
import {
  calculateDepthScore,
  getDeepCutPromptById,
  matchDeepCutAnswer,
} from "@/lib/deep-cut-engine";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const submitSchema = z.object({
  promptId: z.string().min(1).max(80),
  rawAnswer: z.string().max(120),
});

export async function POST(req: Request) {
  const startedAt = performance.now();
  const ip = getClientIp(req);
  const limit = checkRateLimit(`dc:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    metric("deepdown.deep_cut.submitted", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many submissions. Please wait a moment." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid submission payload" },
      { status: 400 },
    );
  }

  const prompt = getDeepCutPromptById(parsed.data.promptId);
  if (!prompt) {
    return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  }

  const match = matchDeepCutAnswer(prompt, parsed.data.rawAnswer);
  let liveCounts: Record<string, number> = {};
  let persisted = false;

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      if (match.matched && match.answer) {
        const { data, error } = await supabase.rpc("record_deep_cut_answer", {
          p_prompt_id: prompt.id,
          p_canonical_answer: match.answer.canonical,
        });
        if (!error && data && typeof data === "object" && "counts" in data) {
          liveCounts = (data as { counts: Record<string, number> }).counts || {};
          persisted = true;
        }
      } else {
        const { data, error } = await supabase
          .from("prompt_answer_counts")
          .select("canonical_answer, submissions_count")
          .eq("prompt_id", prompt.id);
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            liveCounts[row.canonical_answer] = Number(row.submissions_count) || 0;
          }
        }
      }
    } catch {
      // Gracefully fall back to curated prior weights
    }
  }

  const result = calculateDepthScore(prompt, parsed.data.rawAnswer, liveCounts);

  metric("deepdown.deep_cut.submitted", 1, {
    mode: prompt.mode,
    outcome: result.matched ? "hit" : "miss",
  });
  metric("deepdown.api.duration_ms", performance.now() - startedAt, {
    route: "deep-cut-submit",
  });

  return NextResponse.json({
    ...result,
    promptId: prompt.id,
    persisted,
  });
}
