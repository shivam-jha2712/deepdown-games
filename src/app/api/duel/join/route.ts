import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const joinSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-HJ-NP-Z2-9]{6}$/),
  playerName: z.string().trim().min(1).max(24),
  playerToken: z.string().min(16).max(128).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`duel-join:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many join attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid 6-character room code and nickname." },
      { status: 400 },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Backend unavailable." }, { status: 503 });
  }

  const playerToken = parsed.data.playerToken || randomBytes(24).toString("hex");
  const { data, error } = await supabase.rpc("join_duel_room", {
    p_code: parsed.data.code,
    p_player_name: parsed.data.playerName.replace(/[<>]/g, ""),
    p_player_token: playerToken,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Room not found or expired." },
      { status: 404 },
    );
  }

  metric("deepdown.duel.joined", 1, { outcome: "success" });

  const d = data as {
    code: string;
    game_type: "deep-cut" | "size-estimator";
    mode: "india" | "international";
    status: string;
    prompt_ids: string[];
    player_id: string;
    player_name: string;
    is_host: boolean;
  };

  return NextResponse.json({
    code: d.code,
    gameType: d.game_type,
    mode: d.mode,
    status: d.status,
    promptIds: d.prompt_ids,
    playerId: d.player_id,
    playerName: d.player_name,
    isHost: d.is_host,
    playerToken,
  });
}
