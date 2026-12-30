import { NextResponse } from "next/server";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { getSizePromptById, scoreSizeEstimate } from "@/lib/size-engine";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  promptId: z.string().min(1).max(80),
  guess: z.number().finite().positive().max(10_000_000),
});

export async function POST(req: Request) {
  const startedAt = performance.now();
  const ip = getClientIp(req);
  const limit = checkRateLimit(`sz:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    metric("deepdown.size_estimator.submitted", 1, { outcome: "rate_limited" });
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

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid guess value" }, { status: 400 });
  }

  const prompt = getSizePromptById(parsed.data.promptId);
  if (!prompt) {
    return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  }

  const result = scoreSizeEstimate(parsed.data.guess, prompt.actualValue);
  let community: { totalPlays: number; avgErrorPct: number; avgScore: number } | null = null;
  let persisted = false;

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("record_size_estimate", {
        p_prompt_id: prompt.id,
        p_error_pct: result.errorPct,
        p_score: result.score,
      });
      if (!error && data && typeof data === "object") {
        const d = data as {
          total_plays?: number;
          avg_error_pct?: number;
          avg_score?: number;
        };
        community = {
          totalPlays: Number(d.total_plays ?? 0),
          avgErrorPct: Number(d.avg_error_pct ?? 0),
          avgScore: Number(d.avg_score ?? 0),
        };
        persisted = true;
      }
    } catch {
      // graceful fallback
    }
  }

  metric("deepdown.size_estimator.submitted", 1, {
    mode: prompt.mode,
    outcome: result.score >= 560 ? "accurate" : "wide",
  });
  metric("deepdown.api.duration_ms", performance.now() - startedAt, {
    route: "size-estimator-submit",
  });

  return NextResponse.json({
    ...result,
    promptId: prompt.id,
    fact: prompt.fact,
    community,
    persisted,
  });
}
