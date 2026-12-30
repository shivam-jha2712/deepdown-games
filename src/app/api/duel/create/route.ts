import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { getDeepCutPromptById, selectDeepCutDeck } from "@/lib/deep-cut-engine";
import { getSizePromptById, selectSizeDeck } from "@/lib/size-engine";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(): string {
  const bytes = randomBytes(6);
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return out;
}

const createSchema = z.object({
  gameType: z.enum(["deep-cut", "size-estimator"]),
  mode: z.enum(["india", "international"]),
  hostName: z.string().trim().min(1).max(24),
  deckType: z.enum(["daily", "shuffle"]).default("shuffle"),
  customPromptIds: z.array(z.string().min(1).max(80)).length(7).optional(),
});

export async function POST(req: Request) {
  const startedAt = performance.now();
  const ip = getClientIp(req);
  const limit = checkRateLimit(`duel-create:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many rooms created recently. Try again shortly." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid nickname (1–24 characters)." },
      { status: 400 },
    );
  }

  const { gameType, mode, hostName, deckType, customPromptIds } = parsed.data;
  let promptIds: string[];

  if (customPromptIds) {
    const valid = customPromptIds.every((id) =>
      gameType === "deep-cut" ? Boolean(getDeepCutPromptById(id)) : Boolean(getSizePromptById(id)),
    );
    if (!valid) {
      return NextResponse.json({ error: "Invalid prompt IDs supplied." }, { status: 400 });
    }
    promptIds = customPromptIds;
  } else {
    promptIds =
      gameType === "deep-cut"
        ? selectDeepCutDeck(mode, deckType).map((p) => p.id)
        : selectSizeDeck(mode, deckType).map((p) => p.id);
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Multiplayer backend is currently unavailable." },
      { status: 503 },
    );
  }

  const playerToken = randomBytes(24).toString("hex");
  let lastError = "Failed to create room.";

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code = generateRoomCode();
    const { data, error } = await supabase.rpc("create_duel_room", {
      p_code: code,
      p_game_type: gameType,
      p_mode: mode,
      p_prompt_ids: promptIds,
      p_host_name: hostName.replace(/[<>]/g, ""),
      p_host_token: playerToken,
    });

    if (!error && data && typeof data === "object") {
      metric("deepdown.duel.created", 1, { gameType, mode });
      metric("deepdown.api.duration_ms", performance.now() - startedAt, {
        route: "duel-create",
      });
      const d = data as { code: string; player_id: string };
      return NextResponse.json({
        code: d.code,
        playerId: d.player_id,
        playerToken,
        gameType,
        mode,
        promptIds,
      });
    }
    lastError = error?.message || lastError;
  }

  return NextResponse.json({ error: lastError }, { status: 500 });
}
