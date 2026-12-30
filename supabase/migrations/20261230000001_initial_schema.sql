-- DeepDown initial schema (matches live Supabase project enuzcgvuzdvhzbuoalvz).
-- Zero signup required; default-deny RLS on duel tables; all mutations via validated SECURITY DEFINER RPCs.
-- Note: pgcrypto is pre-installed in the `extensions` schema on Supabase.

CREATE TABLE IF NOT EXISTS public.prompt_answer_counts (
  prompt_id text NOT NULL CHECK (char_length(prompt_id) BETWEEN 1 AND 80),
  canonical_answer text NOT NULL CHECK (char_length(canonical_answer) BETWEEN 1 AND 120),
  submissions_count integer NOT NULL DEFAULT 1 CHECK (submissions_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (prompt_id, canonical_answer)
);

CREATE TABLE IF NOT EXISTS public.size_estimate_stats (
  prompt_id text PRIMARY KEY CHECK (char_length(prompt_id) BETWEEN 1 AND 80),
  total_plays integer NOT NULL DEFAULT 0 CHECK (total_plays >= 0),
  sum_error_pct double precision NOT NULL DEFAULT 0 CHECK (sum_error_pct >= 0),
  sum_score bigint NOT NULL DEFAULT 0 CHECK (sum_score >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.duel_rooms (
  code text PRIMARY KEY CHECK (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  game_type text NOT NULL CHECK (game_type IN ('deep-cut', 'size-estimator')),
  mode text NOT NULL CHECK (mode IN ('india', 'international')),
  prompt_ids jsonb NOT NULL CHECK (jsonb_typeof(prompt_ids) = 'array' AND jsonb_array_length(prompt_ids) = 7),
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'playing', 'completed')),
  host_token_hash text NOT NULL CHECK (char_length(host_token_hash) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE TABLE IF NOT EXISTS public.duel_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL REFERENCES public.duel_rooms(code) ON DELETE CASCADE,
  player_name text NOT NULL CHECK (char_length(player_name) BETWEEN 1 AND 24),
  token_hash text NOT NULL CHECK (char_length(token_hash) = 64),
  is_host boolean NOT NULL DEFAULT false,
  completed_rounds integer NOT NULL DEFAULT 0 CHECK (completed_rounds BETWEEN 0 AND 7),
  total_score integer NOT NULL DEFAULT 0 CHECK (total_score BETWEEN 0 AND 7000),
  finished_at timestamptz,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_code, token_hash)
);

CREATE TABLE IF NOT EXISTS public.duel_submissions (
  room_code text NOT NULL REFERENCES public.duel_rooms(code) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.duel_players(id) ON DELETE CASCADE,
  round_index integer NOT NULL CHECK (round_index >= 0 AND round_index < 7),
  answer_payload jsonb NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 1000),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_code, player_id, round_index)
);

CREATE INDEX IF NOT EXISTS idx_duel_players_room_code ON public.duel_players(room_code);
CREATE INDEX IF NOT EXISTS idx_duel_submissions_room_code ON public.duel_submissions(room_code);
CREATE INDEX IF NOT EXISTS idx_duel_rooms_expires_at ON public.duel_rooms(expires_at);

ALTER TABLE public.prompt_answer_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.size_estimate_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duel_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duel_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duel_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_prompt_answer_counts"
  ON public.prompt_answer_counts FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "public_read_size_estimate_stats"
  ON public.size_estimate_stats FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "deny_direct_duel_rooms"
  ON public.duel_rooms FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "deny_direct_duel_players"
  ON public.duel_players FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "deny_direct_duel_submissions"
  ON public.duel_submissions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.record_deep_cut_answer(
  p_prompt_id text,
  p_canonical_answer text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_counts jsonb;
BEGIN
  IF p_prompt_id IS NULL OR char_length(trim(p_prompt_id)) < 1 OR char_length(trim(p_prompt_id)) > 80 THEN
    RAISE EXCEPTION 'Invalid prompt_id';
  END IF;
  IF p_canonical_answer IS NULL OR char_length(trim(p_canonical_answer)) < 1 OR char_length(trim(p_canonical_answer)) > 120 THEN
    RAISE EXCEPTION 'Invalid canonical_answer';
  END IF;

  INSERT INTO public.prompt_answer_counts (prompt_id, canonical_answer, submissions_count, updated_at)
  VALUES (trim(p_prompt_id), trim(p_canonical_answer), 1, now())
  ON CONFLICT (prompt_id, canonical_answer)
  DO UPDATE SET
    submissions_count = public.prompt_answer_counts.submissions_count + 1,
    updated_at = now();

  SELECT COALESCE(jsonb_object_agg(canonical_answer, submissions_count), '{}'::jsonb)
    INTO v_counts
    FROM public.prompt_answer_counts
   WHERE prompt_id = trim(p_prompt_id);

  RETURN jsonb_build_object('prompt_id', trim(p_prompt_id), 'counts', v_counts);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_size_estimate(
  p_prompt_id text,
  p_error_pct double precision,
  p_score integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.size_estimate_stats%ROWTYPE;
BEGIN
  IF p_prompt_id IS NULL OR char_length(trim(p_prompt_id)) < 1 OR char_length(trim(p_prompt_id)) > 80 THEN
    RAISE EXCEPTION 'Invalid prompt_id';
  END IF;
  IF p_score IS NULL OR p_score < 0 OR p_score > 1000 THEN
    RAISE EXCEPTION 'Invalid score';
  END IF;
  IF p_error_pct IS NULL OR p_error_pct < 0 OR p_error_pct > 1000000 THEN
    RAISE EXCEPTION 'Invalid error_pct';
  END IF;

  INSERT INTO public.size_estimate_stats (prompt_id, total_plays, sum_error_pct, sum_score, updated_at)
  VALUES (trim(p_prompt_id), 1, p_error_pct, p_score, now())
  ON CONFLICT (prompt_id)
  DO UPDATE SET
    total_plays = public.size_estimate_stats.total_plays + 1,
    sum_error_pct = public.size_estimate_stats.sum_error_pct + p_error_pct,
    sum_score = public.size_estimate_stats.sum_score + p_score,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'prompt_id', v_row.prompt_id,
    'total_plays', v_row.total_plays,
    'avg_error_pct', CASE WHEN v_row.total_plays > 0 THEN round((v_row.sum_error_pct / v_row.total_plays)::numeric, 1) ELSE 0 END,
    'avg_score', CASE WHEN v_row.total_plays > 0 THEN round((v_row.sum_score::numeric / v_row.total_plays), 0) ELSE 0 END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_duel_room(
  p_code text, p_game_type text, p_mode text, p_prompt_ids jsonb, p_host_name text, p_host_token text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_code text := upper(trim(p_code));
  v_name text := trim(p_host_name);
  v_token_hash text;
  v_player_id uuid;
BEGIN
  IF v_code !~ '^[A-HJ-NP-Z2-9]{6}$' THEN RAISE EXCEPTION 'Invalid room code format'; END IF;
  IF p_game_type NOT IN ('deep-cut', 'size-estimator') THEN RAISE EXCEPTION 'Invalid game type'; END IF;
  IF p_mode NOT IN ('india', 'international') THEN RAISE EXCEPTION 'Invalid mode'; END IF;
  IF p_prompt_ids IS NULL OR jsonb_typeof(p_prompt_ids) <> 'array' OR jsonb_array_length(p_prompt_ids) <> 7 THEN
    RAISE EXCEPTION 'prompt_ids must contain exactly 7 items';
  END IF;
  IF v_name IS NULL OR char_length(v_name) < 1 OR char_length(v_name) > 24 THEN RAISE EXCEPTION 'Invalid player name'; END IF;
  IF p_host_token IS NULL OR char_length(p_host_token) < 16 OR char_length(p_host_token) > 128 THEN RAISE EXCEPTION 'Invalid host token'; END IF;
  v_token_hash := encode(extensions.digest(p_host_token, 'sha256'), 'hex');
  INSERT INTO public.duel_rooms (code, game_type, mode, prompt_ids, status, host_token_hash)
  VALUES (v_code, p_game_type, p_mode, p_prompt_ids, 'lobby', v_token_hash);
  INSERT INTO public.duel_players (room_code, player_name, token_hash, is_host)
  VALUES (v_code, v_name, v_token_hash, true) RETURNING id INTO v_player_id;
  RETURN jsonb_build_object('code', v_code, 'game_type', p_game_type, 'mode', p_mode, 'status', 'lobby', 'prompt_ids', p_prompt_ids, 'player_id', v_player_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.join_duel_room(p_code text, p_player_name text, p_player_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_code text := upper(trim(p_code));
  v_name text := trim(p_player_name);
  v_token_hash text;
  v_room public.duel_rooms%ROWTYPE;
  v_existing public.duel_players%ROWTYPE;
  v_player_id uuid;
  v_player_count integer;
BEGIN
  IF v_code !~ '^[A-HJ-NP-Z2-9]{6}$' THEN RAISE EXCEPTION 'Invalid room code format'; END IF;
  IF v_name IS NULL OR char_length(v_name) < 1 OR char_length(v_name) > 24 THEN RAISE EXCEPTION 'Invalid player name'; END IF;
  IF p_player_token IS NULL OR char_length(p_player_token) < 16 OR char_length(p_player_token) > 128 THEN RAISE EXCEPTION 'Invalid player token'; END IF;
  SELECT * INTO v_room FROM public.duel_rooms WHERE code = v_code AND expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found or expired'; END IF;
  v_token_hash := encode(extensions.digest(p_player_token, 'sha256'), 'hex');
  SELECT * INTO v_existing FROM public.duel_players WHERE room_code = v_code AND token_hash = v_token_hash;
  IF FOUND THEN
    RETURN jsonb_build_object('code', v_room.code, 'game_type', v_room.game_type, 'mode', v_room.mode, 'status', v_room.status, 'prompt_ids', v_room.prompt_ids, 'player_id', v_existing.id, 'player_name', v_existing.player_name, 'is_host', v_existing.is_host);
  END IF;
  SELECT count(*) INTO v_player_count FROM public.duel_players WHERE room_code = v_code;
  IF v_player_count >= 8 THEN RAISE EXCEPTION 'Room is full (max 8 players)'; END IF;
  INSERT INTO public.duel_players (room_code, player_name, token_hash, is_host)
  VALUES (v_code, v_name, v_token_hash, false) RETURNING id INTO v_player_id;
  RETURN jsonb_build_object('code', v_room.code, 'game_type', v_room.game_type, 'mode', v_room.mode, 'status', v_room.status, 'prompt_ids', v_room.prompt_ids, 'player_id', v_player_id, 'player_name', v_name, 'is_host', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.start_duel_room(p_code text, p_host_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_code text := upper(trim(p_code));
  v_token_hash text;
  v_room public.duel_rooms%ROWTYPE;
BEGIN
  IF p_host_token IS NULL OR char_length(p_host_token) < 16 OR char_length(p_host_token) > 128 THEN RAISE EXCEPTION 'Invalid host token'; END IF;
  v_token_hash := encode(extensions.digest(p_host_token, 'sha256'), 'hex');
  SELECT * INTO v_room FROM public.duel_rooms WHERE code = v_code AND expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found or expired'; END IF;
  IF v_room.host_token_hash <> v_token_hash THEN RAISE EXCEPTION 'Only the room host can start the duel'; END IF;
  UPDATE public.duel_rooms SET status = 'playing' WHERE code = v_code AND status = 'lobby' RETURNING * INTO v_room;
  RETURN jsonb_build_object('code', v_code, 'status', COALESCE(v_room.status, 'playing'));
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_duel_answer(
  p_code text, p_player_token text, p_round_index integer, p_answer_payload jsonb, p_score integer
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_code text := upper(trim(p_code));
  v_token_hash text;
  v_room public.duel_rooms%ROWTYPE;
  v_player public.duel_players%ROWTYPE;
  v_completed integer;
  v_total integer;
  v_unfinished_count integer;
  v_player_count integer;
  v_new_status text;
BEGIN
  IF p_round_index IS NULL OR p_round_index < 0 OR p_round_index > 6 THEN RAISE EXCEPTION 'Invalid round index'; END IF;
  IF p_score IS NULL OR p_score < 0 OR p_score > 1000 THEN RAISE EXCEPTION 'Invalid score'; END IF;
  IF p_player_token IS NULL OR char_length(p_player_token) < 16 OR char_length(p_player_token) > 128 THEN RAISE EXCEPTION 'Invalid player token'; END IF;
  SELECT * INTO v_room FROM public.duel_rooms WHERE code = v_code AND expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found or expired'; END IF;
  v_token_hash := encode(extensions.digest(p_player_token, 'sha256'), 'hex');
  SELECT * INTO v_player FROM public.duel_players WHERE room_code = v_code AND token_hash = v_token_hash;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not registered in this room'; END IF;
  INSERT INTO public.duel_submissions (room_code, player_id, round_index, answer_payload, score, submitted_at)
  VALUES (v_code, v_player.id, p_round_index, COALESCE(p_answer_payload, '{}'::jsonb), p_score, now())
  ON CONFLICT (room_code, player_id, round_index) DO NOTHING;
  SELECT count(*)::integer, COALESCE(sum(score), 0)::integer INTO v_completed, v_total
    FROM public.duel_submissions WHERE room_code = v_code AND player_id = v_player.id;
  UPDATE public.duel_players SET completed_rounds = v_completed, total_score = v_total,
    finished_at = CASE WHEN v_completed >= 7 AND finished_at IS NULL THEN now() ELSE finished_at END
   WHERE id = v_player.id;
  v_new_status := v_room.status;
  IF v_room.status = 'lobby' AND v_completed > 0 THEN v_new_status := 'playing'; END IF;
  SELECT count(*)::integer, count(*) FILTER (WHERE completed_rounds < 7)::integer INTO v_player_count, v_unfinished_count
    FROM public.duel_players WHERE room_code = v_code;
  IF v_player_count >= 2 AND v_unfinished_count = 0 THEN v_new_status := 'completed'; END IF;
  IF v_new_status <> v_room.status THEN UPDATE public.duel_rooms SET status = v_new_status WHERE code = v_code; END IF;
  RETURN jsonb_build_object('code', v_code, 'status', v_new_status, 'completed_rounds', v_completed, 'total_score', v_total);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_duel_room_state(p_code text, p_viewer_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_code text := upper(trim(p_code));
  v_room public.duel_rooms%ROWTYPE;
  v_viewer_hash text;
  v_viewer_id uuid;
  v_viewer_completed integer := 0;
  v_players jsonb;
  v_submissions jsonb;
BEGIN
  SELECT * INTO v_room FROM public.duel_rooms WHERE code = v_code AND expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found or expired'; END IF;
  IF p_viewer_token IS NOT NULL AND char_length(p_viewer_token) BETWEEN 16 AND 128 THEN
    v_viewer_hash := encode(extensions.digest(p_viewer_token, 'sha256'), 'hex');
    SELECT id, completed_rounds INTO v_viewer_id, v_viewer_completed
      FROM public.duel_players WHERE room_code = v_code AND token_hash = v_viewer_hash;
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id, 'player_name', p.player_name, 'is_host', p.is_host,
    'is_self', (v_viewer_id IS NOT NULL AND p.id = v_viewer_id),
    'completed_rounds', p.completed_rounds, 'total_score', p.total_score,
    'finished_at', p.finished_at, 'joined_at', p.joined_at
  ) ORDER BY p.total_score DESC, p.finished_at ASC NULLS LAST, p.joined_at ASC), '[]'::jsonb)
  INTO v_players FROM public.duel_players p WHERE p.room_code = v_code;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'player_id', s.player_id, 'round_index', s.round_index, 'submitted', true,
    'revealed', ((v_viewer_id IS NOT NULL AND s.player_id = v_viewer_id) OR v_viewer_completed >= 7 OR EXISTS (SELECT 1 FROM public.duel_submissions vs WHERE vs.room_code = v_code AND vs.player_id = v_viewer_id AND vs.round_index = s.round_index)),
    'score', CASE WHEN ((v_viewer_id IS NOT NULL AND s.player_id = v_viewer_id) OR v_viewer_completed >= 7 OR EXISTS (SELECT 1 FROM public.duel_submissions vs WHERE vs.room_code = v_code AND vs.player_id = v_viewer_id AND vs.round_index = s.round_index)) THEN s.score ELSE NULL END,
    'answer_payload', CASE WHEN ((v_viewer_id IS NOT NULL AND s.player_id = v_viewer_id) OR v_viewer_completed >= 7 OR EXISTS (SELECT 1 FROM public.duel_submissions vs WHERE vs.room_code = v_code AND vs.player_id = v_viewer_id AND vs.round_index = s.round_index)) THEN s.answer_payload ELSE NULL END
  ) ORDER BY s.round_index ASC, s.submitted_at ASC), '[]'::jsonb)
  INTO v_submissions FROM public.duel_submissions s WHERE s.room_code = v_code;
  RETURN jsonb_build_object('code', v_room.code, 'game_type', v_room.game_type, 'mode', v_room.mode, 'status', v_room.status, 'prompt_ids', v_room.prompt_ids, 'created_at', v_room.created_at, 'expires_at', v_room.expires_at, 'viewer_player_id', v_viewer_id, 'players', v_players, 'submissions', v_submissions);
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_deep_cut_answer(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_size_estimate(text, double precision, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_duel_room(text, text, text, jsonb, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_duel_room(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_duel_room(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_duel_answer(text, text, integer, jsonb, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_duel_room_state(text, text) TO anon, authenticated;
