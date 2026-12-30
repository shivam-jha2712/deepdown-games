import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const upperCode = code.trim().toUpperCase();

  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(upperCode)) {
    return NextResponse.json({ error: "Invalid room code." }, { status: 400 });
  }

  const viewerToken = req.headers.get("x-player-token") || "";
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Backend unavailable." }, { status: 503 });
  }

  const { data, error } = await supabase.rpc("get_duel_room_state", {
    p_code: upperCode,
    p_viewer_token: viewerToken,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Room not found or expired." },
      { status: 404 },
    );
  }

  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
