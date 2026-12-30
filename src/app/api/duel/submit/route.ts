import { NextResponse } from "next/server";
import { z } from "zod";
import { metric } from "@vercel/functions";
import {
  calculateDepthScore,
  getDeepCutPromptById,
  matchDeepCutAnswer,
} from "@/lib/deep-cut-engine";
import { getSizePromptById, scoreSizeEstimate } from "@/lib/size-engine";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const submitSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-HJ-NP-Z2-9]{6}$/),
  playerToken: z.string().min(16).max(128),
  roundIndex: z.number().int().min(0).max(6),
  gameType: z.enum(["deep-cut", "size-estimator"]),
  promptId: z.string().min(1).max(80),
  rawAnswer: z.string().max(120).optional(),
  guess: z.number().finite().positive().max(10_000_000).optional(),
});

/**
 * Re-computes scores authoritatively on the server from the raw guess/answer
 * so clients cannot spoof scores in Rival Duel.
 */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`duel-sub:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid duel submission." }, { status: 400 });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Backend unavailable." }, { status: 503 });
  }

  const { code, playerToken, roundIndex, gameType, promptId, rawAnswer, guess } =
    parsed.data;

  let authoritativeScore = 0;
  let answerPayload: Record<string, unknown> = {};
  let roundReveal: Record<string, unknown> = {};

  if (gameType === "deep-cut") {
    const prompt = getDeepCutPromptById(promptId);
    if (!prompt) {
      return NextResponse.json({ error: "Prompt not found." }, { status: 404 });
    }
    const text = (rawAnswer ?? "").trim();
    const match = matchDeepCutAnswer(prompt, text);
    let liveCounts: Record<string, number> = {};
    if (match.matched && match.answer) {
      try {
        const { data } = await supabase.rpc("record_deep_cut_answer", {
          p_prompt_id: prompt.id,
          p_canonical_answer: match.answer.canonical,
        });
        if (data && typeof data === "object" && "counts" in data) {
          liveCounts = (data as { counts: Record<string, number> }).counts || {};
        }
      } catch {
        // fallback to prior weights
      }
    }
    const result = calculateDepthScore(prompt, text, liveCounts);
    authoritativeScore = result.depthMeters;
    answerPayload = {
      label: result.canonical ?? (text || "Skipped"),
      matched: result.matched,
      rarityPct: result.rarityPct,
      tier: result.tier,
    };
    roundReveal = { ...result, promptId: prompt.id };
  } else {
    const prompt = getSizePromptById(promptId);
    if (!prompt) {
      return NextResponse.json({ error: "Prompt not found." }, { status: 404 });
    }
    const safeGuess = typeof guess === "number" ? guess : prompt.minScale;
    const result = scoreSizeEstimate(safeGuess, prompt.actualValue);
    try {
      await supabase.rpc("record_size_estimate", {
        p_prompt_id: prompt.id,
        p_error_pct: result.errorPct,
        p_score: result.score,
      });
    } catch {
      // non-fatal
    }
    authoritativeScore = result.score;
    answerPayload = {
      guess: result.guess,
      errorPct: result.errorPct,
      tier: result.tier,
      unitShort: prompt.unitShort,
      actualValue: prompt.actualValue,
    };
    roundReveal = { ...result, promptId: prompt.id, fact: prompt.fact };
  }

  const { data, error } = await supabase.rpc("submit_duel_answer", {
    p_code: code,
    p_player_token: playerToken,
    p_round_index: roundIndex,
    p_answer_payload: answerPayload,
    p_score: authoritativeScore,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Could not record duel submission." },
      { status: 400 },
    );
  }

  metric("deepdown.duel.answer_submitted", 1, { gameType });

  return NextResponse.json({
    room: data,
    reveal: roundReveal,
    score: authoritativeScore,
  });
}
