import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase-server";

const startSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-HJ-NP-Z2-9]{6}$/),
  hostToken: z.string().min(16).max(128),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = startSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Backend unavailable." }, { status: 503 });
  }

  const { data, error } = await supabase.rpc("start_duel_room", {
    p_code: parsed.data.code,
    p_host_token: parsed.data.hostToken,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Unable to start duel." },
      { status: 403 },
    );
  }

  return NextResponse.json(data);
}
