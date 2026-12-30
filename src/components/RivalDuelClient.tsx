"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Copy,
  Check,
  Users,
  Trophy,
  Swords,
  Smartphone,
  Globe,
  RotateCcw,
} from "lucide-react";
import type { DeepCutPrompt, SizePrompt } from "@/data/types";
import type { GameMode, PlayableGameType } from "@/lib/games-registry";
import {
  calculateDepthScore,
  getDeepCutPromptById,
  getTodayKey,
  selectDeepCutDeck,
} from "@/lib/deep-cut-engine";
import {
  formatMetricValue,
  getSizePromptById,
  scoreSizeEstimate,
  selectSizeDeck,
  sliderToValue,
} from "@/lib/size-engine";
import {
  saveScorecard,
  type DuelRoundRecord,
} from "@/lib/local-scorecard";
import { ModeToggle } from "./ModeToggle";
import { VernierCaliper } from "./VernierCaliper";
import { playClick, playRevealChime } from "@/lib/sound";

interface DuelPlayer {
  id: string;
  player_name: string;
  is_host: boolean;
  is_self: boolean;
  completed_rounds: number;
  total_score: number;
  finished_at: string | null;
}

interface DuelSubmission {
  player_id: string;
  round_index: number;
  submitted: boolean;
  revealed: boolean;
  score: number | null;
  answer_payload: {
    label?: string;
    matched?: boolean;
    rarityPct?: number;
    tier?: string;
    guess?: number;
    errorPct?: number;
    unitShort?: string;
    actualValue?: number;
  } | null;
}

interface RoomState {
  code: string;
  game_type: PlayableGameType;
  mode: GameMode;
  status: "lobby" | "playing" | "completed";
  prompt_ids: string[];
  viewer_player_id: string | null;
  players: DuelPlayer[];
  submissions: DuelSubmission[];
}

interface SavedSession {
  code: string;
  playerToken: string;
  playerId: string;
  playerName: string;
}

const SESSION_KEY = "deepdown_duel_sessions_v1";

function loadSession(code: string): SavedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const map = JSON.parse(window.localStorage.getItem(SESSION_KEY) || "{}") as Record<
      string,
      SavedSession
    >;
    return map[code.toUpperCase()] ?? null;
  } catch {
    return null;
  }
}

function saveSession(session: SavedSession): void {
  if (typeof window === "undefined") return;
  try {
    const map = JSON.parse(window.localStorage.getItem(SESSION_KEY) || "{}") as Record<
      string,
      SavedSession
    >;
    map[session.code.toUpperCase()] = session;
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

interface RivalDuelClientProps {
  initialRoomCode?: string;
  initialGame?: PlayableGameType;
  initialMode?: GameMode;
}

type ViewPhase =
  | "setup"
  | "online-lobby"
  | "online-play"
  | "online-results"
  | "local-play"
  | "local-handoff"
  | "local-results";

export function RivalDuelClient({
  initialRoomCode = "",
  initialGame = "deep-cut",
  initialMode = "india",
}: RivalDuelClientProps) {
  const [phase, setPhase] = useState<ViewPhase>("setup");
  const [tab, setTab] = useState<"online" | "join" | "local">(
    initialRoomCode ? "join" : "online",
  );

  // Setup state
  const [gameType, setGameType] = useState<PlayableGameType>(initialGame);
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [hostName, setHostName] = useState("");
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [joinName, setJoinName] = useState("");
  const [p1Name, setP1Name] = useState("Player 1");
  const [p2Name, setP2Name] = useState("Player 2");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Online room state
  const [session, setSession] = useState<SavedSession | null>(null);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [onlineRoundIdx, setOnlineRoundIdx] = useState(0);
  const [onlineSavedToLocal, setOnlineSavedToLocal] = useState(false);

  // Active round input
  const [dcInput, setDcInput] = useState("");
  const [szGuess, setSzGuess] = useState<number>(100);
  const [roundRevealed, setRoundRevealed] = useState<{
    score: number;
    label: string;
    detail: string;
  } | null>(null);

  // Local Pass & Play state
  const [localDcDeck, setLocalDcDeck] = useState<DeepCutPrompt[]>([]);
  const [localSzDeck, setLocalSzDeck] = useState<SizePrompt[]>([]);
  const [localTurn, setLocalTurn] = useState<1 | 2>(1);
  const [localRoundIdx, setLocalRoundIdx] = useState(0);
  const [p1Rounds, setP1Rounds] = useState<Array<{ label: string; score: number }>>([]);
  const [p2Rounds, setP2Rounds] = useState<Array<{ label: string; score: number }>>([]);

  // Check if user already joined the linked room in localStorage
  useEffect(() => {
    if (!initialRoomCode) return;
    const saved = loadSession(initialRoomCode);
    if (saved) {
      setSession(saved);
      setPhase("online-lobby");
    }
  }, [initialRoomCode]);

  const fetchRoomState = useCallback(
    async (activeSession: SavedSession) => {
      try {
        const res = await fetch(`/api/duel/${activeSession.code}`, {
          headers: { "x-player-token": activeSession.playerToken },
          cache: "no-store",
        });
        if (!res.ok) return null;
        const data = (await res.json()) as RoomState;
        setRoomState(data);
        return data;
      } catch {
        return null;
      }
    },
    [],
  );

  // Poll room state in lobby & results
  useEffect(() => {
    if (!session) return;
    if (phase !== "online-lobby" && phase !== "online-results" && phase !== "online-play") {
      return;
    }
    void fetchRoomState(session);
    const interval = window.setInterval(() => {
      void fetchRoomState(session);
    }, 2500);
    return () => window.clearInterval(interval);
  }, [session, phase, fetchRoomState]);

  const getOnlinePromptIds = () => roomState?.prompt_ids ?? [];
  const getCurrentOnlineDcPrompt = (): DeepCutPrompt | undefined => {
    const id = getOnlinePromptIds()[onlineRoundIdx];
    return id ? getDeepCutPromptById(id) : undefined;
  };
  const getCurrentOnlineSzPrompt = (): SizePrompt | undefined => {
    const id = getOnlinePromptIds()[onlineRoundIdx];
    return id ? getSizePromptById(id) : undefined;
  };

  // Initialize caliper value when online size prompt changes
  useEffect(() => {
    if (phase === "online-play" && roomState?.game_type === "size-estimator") {
      const p = getCurrentOnlineSzPrompt();
      if (p) setSzGuess(sliderToValue(p, 0.5));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, onlineRoundIdx, roomState?.code, roomState?.game_type]);

  // Save completed online duel once to local scorecard
  useEffect(() => {
    if (
      phase === "online-results" &&
      roomState &&
      session &&
      !onlineSavedToLocal &&
      roomState.players.length >= 2
    ) {
      const selfPlayer = roomState.players.find((p) => p.is_self) ?? roomState.players[0];
      const oppPlayer =
        roomState.players.find((p) => p.id !== selfPlayer.id) ?? roomState.players[1];
      if (selfPlayer.completed_rounds < 7 || oppPlayer.completed_rounds < 7) return;

      const rounds: DuelRoundRecord[] = roomState.prompt_ids.map((pid, idx) => {
        const s1 = roomState.submissions.find(
          (s) => s.player_id === selfPlayer.id && s.round_index === idx,
        );
        const s2 = roomState.submissions.find(
          (s) => s.player_id === oppPlayer.id && s.round_index === idx,
        );
        const label =
          roomState.game_type === "deep-cut"
            ? getDeepCutPromptById(pid)?.prompt ?? pid
            : getSizePromptById(pid)?.title ?? pid;
        return {
          roundIndex: idx,
          promptLabel: label,
          player1Answer:
            roomState.game_type === "deep-cut"
              ? s1?.answer_payload?.label ?? "—"
              : s1?.answer_payload?.guess != null
                ? formatMetricValue(
                    s1.answer_payload.guess,
                    s1.answer_payload.unitShort ?? "",
                  )
                : "—",
          player1Score: s1?.score ?? 0,
          player2Answer:
            roomState.game_type === "deep-cut"
              ? s2?.answer_payload?.label ?? "—"
              : s2?.answer_payload?.guess != null
                ? formatMetricValue(
                    s2.answer_payload.guess,
                    s2.answer_payload.unitShort ?? "",
                  )
                : "—",
          player2Score: s2?.score ?? 0,
        };
      });

      const winner =
        selfPlayer.total_score > oppPlayer.total_score
          ? "p1"
          : oppPlayer.total_score > selfPlayer.total_score
            ? "p2"
            : "tie";

      saveScorecard({
        id: `duel-${roomState.code}-${selfPlayer.id}`,
        gameType: "rival-duel",
        subGame: roomState.game_type,
        mode: roomState.mode,
        deckType: "duel",
        dateKey: getTodayKey(),
        completedAt: new Date().toISOString(),
        totalScore: selfPlayer.total_score,
        maxScore: 7000,
        rankLabel:
          winner === "p1"
            ? `Won vs ${oppPlayer.player_name}`
            : winner === "p2"
              ? `Lost to ${oppPlayer.player_name}`
              : `Tied ${oppPlayer.player_name}`,
        duelMeta: {
          roomCode: roomState.code,
          player1Name: selfPlayer.player_name,
          player1Total: selfPlayer.total_score,
          player2Name: oppPlayer.player_name,
          player2Total: oppPlayer.total_score,
          winner,
          rounds,
        },
      });
      setOnlineSavedToLocal(true);
    }
  }, [phase, roomState, session, onlineSavedToLocal]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = hostName.trim();
    if (!cleanName) {
      setErrorMsg("Enter your nickname to host a room.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/duel/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameType,
          mode,
          hostName: cleanName,
          deckType: "shuffle",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not create room.");
        return;
      }
      const nextSession: SavedSession = {
        code: data.code,
        playerToken: data.playerToken,
        playerId: data.playerId,
        playerName: cleanName,
      };
      saveSession(nextSession);
      setSession(nextSession);
      setOnlineSavedToLocal(false);
      await fetchRoomState(nextSession);
      setPhase("online-lobby");
    } catch {
      setErrorMsg("Network error creating room.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const code = joinCode.trim().toUpperCase();
    const cleanName = joinName.trim();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
      setErrorMsg("Enter a valid 6-character room code.");
      return;
    }
    if (!cleanName) {
      setErrorMsg("Enter your nickname.");
      return;
    }
    setBusy(true);
    try {
      const existing = loadSession(code);
      const res = await fetch("/api/duel/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          playerName: cleanName,
          playerToken: existing?.playerToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Room not found or expired.");
        return;
      }
      const nextSession: SavedSession = {
        code: data.code,
        playerToken: data.playerToken,
        playerId: data.playerId,
        playerName: data.playerName,
      };
      saveSession(nextSession);
      setSession(nextSession);
      setOnlineSavedToLocal(false);
      await fetchRoomState(nextSession);
      setPhase("online-lobby");
    } catch {
      setErrorMsg("Network error joining room.");
    } finally {
      setBusy(false);
    }
  };

  const handleStartOnlinePlay = async () => {
    if (!session || !roomState) return;
    playClick();
    // Mark lobby -> playing if viewer is host (non-blocking)
    const self = roomState.players.find((p) => p.is_self);
    if (self?.is_host && roomState.status === "lobby") {
      await fetch("/api/duel/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: session.code,
          hostToken: session.playerToken,
        }),
      }).catch(() => {});
    }
    const alreadyDone = self?.completed_rounds ?? 0;
    if (alreadyDone >= 7) {
      setPhase("online-results");
      return;
    }
    setOnlineRoundIdx(alreadyDone);
    setDcInput("");
    setRoundRevealed(null);
    setPhase("online-play");
  };

  const handleSubmitOnlineRound = async (skip = false) => {
    if (!session || !roomState || roundRevealed || busy) return;
    const promptId = roomState.prompt_ids[onlineRoundIdx];
    setBusy(true);
    try {
      const payload =
        roomState.game_type === "deep-cut"
          ? {
              code: session.code,
              playerToken: session.playerToken,
              roundIndex: onlineRoundIdx,
              gameType: "deep-cut" as const,
              promptId,
              rawAnswer: skip ? "" : dcInput,
            }
          : {
              code: session.code,
              playerToken: session.playerToken,
              roundIndex: onlineRoundIdx,
              gameType: "size-estimator" as const,
              promptId,
              guess: szGuess,
            };

      const res = await fetch("/api/duel/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit answer.");
        return;
      }

      const score = Number(data.score ?? 0);
      playRevealChime(score / 1000);
      if (roomState.game_type === "deep-cut") {
        const rev = data.reveal as { canonical?: string; tier?: string; rarityPct?: number };
        setRoundRevealed({
          score,
          label: rev.canonical ?? (skip ? "Skipped" : dcInput || "Unmatched"),
          detail: rev.tier ? `${rev.tier} · ${rev.rarityPct?.toFixed(1) ?? 0}% share` : "Miss",
        });
      } else {
        const rev = data.reveal as { actualValue: number; errorPct: number; tier: string };
        const p = getSizePromptById(promptId);
        setRoundRevealed({
          score,
          label: `Actual: ${formatMetricValue(rev.actualValue, p?.unitShort ?? "")}`,
          detail: `${rev.tier} · ${rev.errorPct}% error`,
        });
      }
      await fetchRoomState(session);
    } finally {
      setBusy(false);
    }
  };

  const handleNextOnlineRound = () => {
    playClick();
    if (onlineRoundIdx >= 6) {
      setPhase("online-results");
      return;
    }
    setOnlineRoundIdx((i) => i + 1);
    setDcInput("");
    setRoundRevealed(null);
  };

  const copyInviteLink = async () => {
    if (!roomState) return;
    playClick();
    const url = `${window.location.origin}/games/rival-duel?room=${roomState.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  // --- LOCAL PASS & PLAY ---
  const handleStartLocal = (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    if (gameType === "deep-cut") {
      const deck = selectDeepCutDeck(mode, "shuffle");
      setLocalDcDeck(deck);
    } else {
      const deck = selectSizeDeck(mode, "shuffle");
      setLocalSzDeck(deck);
      setSzGuess(deck[0] ? sliderToValue(deck[0], 0.5) : 100);
    }
    setLocalTurn(1);
    setLocalRoundIdx(0);
    setP1Rounds([]);
    setP2Rounds([]);
    setDcInput("");
    setRoundRevealed(null);
    setPhase("local-play");
  };

  const handleSubmitLocalRound = (skip = false) => {
    if (roundRevealed) return;
    if (gameType === "deep-cut") {
      const p = localDcDeck[localRoundIdx];
      if (!p) return;
      const res = calculateDepthScore(p, skip ? "" : dcInput);
      playRevealChime(res.depthMeters / 1000);
      const entry = {
        label: res.canonical ?? (skip ? "Skipped" : dcInput || "Unmatched"),
        score: res.depthMeters,
      };
      if (localTurn === 1) setP1Rounds((prev) => [...prev, entry]);
      else setP2Rounds((prev) => [...prev, entry]);
      setRoundRevealed({
        score: res.depthMeters,
        label: entry.label,
        detail: `${res.tier} · ${res.matched ? `${res.rarityPct.toFixed(1)}% share` : "0m"}`,
      });
    } else {
      const p = localSzDeck[localRoundIdx];
      if (!p) return;
      const res = scoreSizeEstimate(szGuess, p.actualValue);
      playRevealChime(res.score / 1000);
      const entry = {
        label: formatMetricValue(res.guess, p.unitShort),
        score: res.score,
      };
      if (localTurn === 1) setP1Rounds((prev) => [...prev, entry]);
      else setP2Rounds((prev) => [...prev, entry]);
      setRoundRevealed({
        score: res.score,
        label: `Actual: ${formatMetricValue(res.actualValue, p.unitShort)}`,
        detail: `${res.tier} · ${res.errorPct}% error`,
      });
    }
  };

  const handleNextLocal = () => {
    playClick();
    if (localRoundIdx >= 6) {
      if (localTurn === 1) {
        setPhase("local-handoff");
        return;
      }
      // Both players finished -> save locally & show head-to-head scorecard
      const p1Total = p1Rounds.reduce((a, b) => a + b.score, 0);
      const p2Total = p2Rounds.reduce((a, b) => a + b.score, 0);
      const winner = p1Total > p2Total ? "p1" : p2Total > p1Total ? "p2" : "tie";
      const rounds: DuelRoundRecord[] = Array.from({ length: 7 }).map((_, i) => ({
        roundIndex: i,
        promptLabel:
          gameType === "deep-cut"
            ? localDcDeck[i]?.prompt ?? ""
            : localSzDeck[i]?.title ?? "",
        player1Answer: p1Rounds[i]?.label ?? "—",
        player1Score: p1Rounds[i]?.score ?? 0,
        player2Answer: p2Rounds[i]?.label ?? "—",
        player2Score: p2Rounds[i]?.score ?? 0,
      }));

      saveScorecard({
        id: `local-duel-${Date.now()}`,
        gameType: "rival-duel",
        subGame: gameType,
        mode,
        deckType: "duel",
        dateKey: getTodayKey(),
        completedAt: new Date().toISOString(),
        totalScore: p1Total,
        maxScore: 7000,
        rankLabel:
          winner === "p1"
            ? `${p1Name} beat ${p2Name}`
            : winner === "p2"
              ? `${p2Name} beat ${p1Name}`
              : `Tied ${p2Name}`,
        duelMeta: {
          player1Name: p1Name,
          player1Total: p1Total,
          player2Name: p2Name,
          player2Total: p2Total,
          winner,
          rounds,
        },
      });
      setPhase("local-results");
      return;
    }

    const nextIdx = localRoundIdx + 1;
    setLocalRoundIdx(nextIdx);
    setDcInput("");
    setRoundRevealed(null);
    if (gameType === "size-estimator" && localSzDeck[nextIdx]) {
      setSzGuess(sliderToValue(localSzDeck[nextIdx], 0.5));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-3 border-b border-[#e2c588]/12 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
            Head-to-Head · Same 7 Questions
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#efeae0] sm:text-4xl">
            Rival Duel
          </h1>
        </div>
        {phase !== "setup" && (
          <button
            type="button"
            onClick={() => {
              playClick();
              setPhase("setup");
              setRoomState(null);
              setSession(null);
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#e2c588]/18 px-3 py-1.5 text-xs text-[#b5ae9f] hover:border-[#e2c588]/40 hover:text-[#efeae0]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Duel Setup
          </button>
        )}
      </div>

      {/* SETUP PHASE */}
      {phase === "setup" && (
        <div className="surface-slate rounded-xl p-6 sm:p-8">
          <div className="surface-recessed inline-flex flex-wrap rounded-lg p-1">
            {[
              { id: "online" as const, label: "Create Online Room", icon: Globe },
              { id: "join" as const, label: "Join Room Code", icon: Users },
              { id: "local" as const, label: "Pass & Play", icon: Smartphone },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setTab(t.id);
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? "metal-brass"
                      : "text-[#a6a095] hover:text-[#efeae0]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <p className="mt-4 rounded-md border border-[#be5342]/45 bg-[#be5342]/12 px-3.5 py-2 text-xs text-[#f0aca0]">
              {errorMsg}
            </p>
          )}

          {(tab === "online" || tab === "local") && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]">
                  Select Game
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "deep-cut", title: "Deep Cut", sub: "Rarity Dive" },
                      { id: "size-estimator", title: "True Scale", sub: "Caliper" },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setGameType(g.id);
                      }}
                      className={`rounded-lg border p-3 text-left transition-all ${
                        gameType === g.id
                          ? "border-[#e2c588]/65 bg-[#e2c588]/12"
                          : "border-white/10 bg-[#10131a] hover:border-white/25"
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#efeae0]">{g.title}</p>
                      <p className="font-mono text-[10px] text-[#9c968a]">{g.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]">
                  Select Edition
                </p>
                <div className="mt-2">
                  <ModeToggle value={mode} onChange={setMode} label="Duel edition" />
                </div>
              </div>
            </div>
          )}

          {tab === "online" && (
            <form onSubmit={handleCreateRoom} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="duel-host-name"
                  className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]"
                >
                  Your Nickname
                </label>
                <input
                  id="duel-host-name"
                  type="text"
                  maxLength={24}
                  required
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="e.g. Aarav"
                  className="surface-recessed mt-1.5 w-full max-w-sm rounded-lg px-4 py-2.5 text-sm text-[#efeae0] placeholder:text-[#6b665d]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
              >
                <Swords className="h-4 w-4" />
                {busy ? "Opening Room…" : "Create Room & Invite Link"}
              </button>
              <p className="text-[11px] text-[#8d877b]">
                Play live together or finish your 7 rounds first and send the link as an async challenge. Rooms expire after 7 days.
              </p>
            </form>
          )}

          {tab === "join" && (
            <form onSubmit={handleJoinRoom} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="duel-join-code"
                    className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]"
                  >
                    6-Character Room Code
                  </label>
                  <input
                    id="duel-join-code"
                    type="text"
                    maxLength={6}
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="K7M4P9"
                    className="surface-recessed mt-1.5 w-full rounded-lg px-4 py-2.5 font-mono text-base uppercase tracking-[0.24em] text-[#e2c588] placeholder:text-[#5c5850]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="duel-join-name"
                    className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]"
                  >
                    Your Nickname
                  </label>
                  <input
                    id="duel-join-name"
                    type="text"
                    maxLength={24}
                    required
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="e.g. Meera"
                    className="surface-recessed mt-1.5 w-full rounded-lg px-4 py-2.5 text-sm text-[#efeae0] placeholder:text-[#6b665d]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
              >
                {busy ? "Joining…" : "Enter Duel Room"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {tab === "local" && (
            <form onSubmit={handleStartLocal} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="local-p1"
                    className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]"
                  >
                    Player 1
                  </label>
                  <input
                    id="local-p1"
                    type="text"
                    maxLength={24}
                    value={p1Name}
                    onChange={(e) => setP1Name(e.target.value || "Player 1")}
                    className="surface-recessed mt-1.5 w-full rounded-lg px-4 py-2.5 text-sm text-[#efeae0]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="local-p2"
                    className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]"
                  >
                    Player 2
                  </label>
                  <input
                    id="local-p2"
                    type="text"
                    maxLength={24}
                    value={p2Name}
                    onChange={(e) => setP2Name(e.target.value || "Player 2")}
                    className="surface-recessed mt-1.5 w-full rounded-lg px-4 py-2.5 text-sm text-[#efeae0]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
              >
                Start Pass & Play Match
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-[11px] text-[#8d877b]">
                Player 1 completes all 7 rounds privately, then passes the device to Player 2 for the exact same deck.
              </p>
            </form>
          )}
        </div>
      )}

      {/* ONLINE LOBBY */}
      {phase === "online-lobby" && roomState && (
        <div className="surface-slate rounded-xl p-6 sm:p-8">
          <div className="flex flex-col gap-5 border-b border-[#e2c588]/12 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49d56]">
                {roomState.game_type === "deep-cut" ? "Deep Cut" : "True Scale"} ·{" "}
                {roomState.mode === "india" ? "India" : "International"}
              </p>
              <div className="mt-1 flex items-center gap-3">
                <p className="font-mono text-4xl font-semibold tracking-[0.22em] text-[#efeae0]">
                  {roomState.code}
                </p>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#e2c588]/30 bg-[#14171f] px-3 py-1.5 text-xs font-medium text-[#e2c588] hover:bg-[#e2c588]/10"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedLink ? "Link Copied" : "Copy Invite"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartOnlinePlay}
              className="metal-brass inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
            >
              Start My 7 Rounds
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a6a095]">
              Players in Room ({roomState.players.length} / 8)
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  className="surface-recessed flex items-center justify-between rounded-lg px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#efeae0]">
                      {p.player_name} {p.is_self && <span className="text-[#c49d56]">(You)</span>}
                    </p>
                    <p className="font-mono text-[10px] text-[#8d877b]">
                      {p.is_host ? "Host" : "Challenger"} · {p.completed_rounds}/7 done
                    </p>
                  </div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#e2c588]">
                    {p.completed_rounds > 0 ? p.total_score : "Ready"}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-[#8d877b]">
              You don&apos;t need to wait — play your 7 rounds right now and your friend can open the invite link anytime to beat your score.
            </p>
          </div>
        </div>
      )}

      {/* ONLINE PLAY */}
      {phase === "online-play" && roomState && (
        <div className="space-y-6">
          <div className="surface-slate rounded-xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#c49d56]">
                Room {roomState.code} · Round {onlineRoundIdx + 1} / 7
              </span>
              <span className="font-mono text-xs text-[#9c968a]">
                Opponent answers stay hidden until you finish each round
              </span>
            </div>

            {roomState.game_type === "deep-cut" ? (
              (() => {
                const p = getCurrentOnlineDcPrompt();
                if (!p) return null;
                return (
                  <div className="mt-5">
                    <span className="rounded border border-[#e2c588]/22 bg-[#e2c588]/8 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#dec084]">
                      {p.category}
                    </span>
                    <h2 className="mt-3 font-serif text-2xl font-semibold text-[#efeae0] sm:text-3xl">
                      {p.prompt}
                    </h2>
                    {!roundRevealed ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSubmitOnlineRound(false);
                        }}
                        className="mt-6 space-y-4"
                      >
                        <input
                          type="text"
                          autoFocus
                          maxLength={100}
                          value={dcInput}
                          onChange={(e) => setDcInput(e.target.value)}
                          placeholder="Type your rarest valid answer…"
                          className="surface-recessed w-full rounded-lg px-4 py-3.5 text-base text-[#efeae0] placeholder:text-[#6f695f]"
                        />
                        <div className="flex justify-between gap-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSubmitOnlineRound(true)}
                            className="rounded-md border border-white/12 px-3 py-2 text-xs text-[#a6a095] hover:text-[#efeae0]"
                          >
                            Skip (0m)
                          </button>
                          <button
                            type="submit"
                            disabled={busy || !dcInput.trim()}
                            className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
                          >
                            {busy ? "Locking…" : "Lock In Dive"}
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                );
              })()
            ) : (
              (() => {
                const p = getCurrentOnlineSzPrompt();
                if (!p) return null;
                return (
                  <div className="mt-5 space-y-5">
                    <div>
                      <span className="rounded border border-[#e2c588]/22 bg-[#e2c588]/8 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#dec084]">
                        {p.category}
                      </span>
                      <h2 className="mt-3 font-serif text-2xl font-semibold text-[#efeae0]">
                        {p.question}
                      </h2>
                    </div>
                    <VernierCaliper
                      prompt={p}
                      value={szGuess}
                      onChange={setSzGuess}
                      revealed={Boolean(roundRevealed)}
                      actualValue={roundRevealed ? p.actualValue : undefined}
                    />
                    {!roundRevealed && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSubmitOnlineRound(false)}
                          className="metal-brass inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold"
                        >
                          {busy ? "Measuring…" : "Lock In Measurement"}
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            )}

            {roundRevealed && (
              <div className="mt-6 flex flex-col gap-4 border-t border-[#e2c588]/12 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9c968a]">
                    {roundRevealed.detail}
                  </p>
                  <p className="mt-0.5 font-serif text-xl font-semibold text-[#efeae0]">
                    {roundRevealed.label}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-mono text-2xl font-semibold tabular-nums text-[#e2c588]">
                    +{roundRevealed.score}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextOnlineRound}
                    className="metal-brass inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
                  >
                    {onlineRoundIdx >= 6 ? "View Standings" : "Next Round"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ONLINE RESULTS / STANDINGS */}
      {phase === "online-results" && roomState && (
        <section className="surface-cardstock rounded-xl p-6 sm:p-8">
          <div className="flex flex-col gap-4 border-b border-[#7e6029]/28 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7e6029]">
                Room {roomState.code} · {roomState.game_type === "deep-cut" ? "Deep Cut" : "True Scale"}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-[#17191f]">
                Duel Standings
              </h2>
            </div>
            <button
              type="button"
              onClick={copyInviteLink}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#17191f] px-4 py-2 text-xs font-semibold text-[#efe9dc]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? "Copied Invite" : "Share Room Link"}
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {roomState.players.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-lg border p-4 ${
                  idx === 0
                    ? "border-[#7e6029]/55 bg-[#e6d9be]"
                    : "border-[#7e6029]/22 bg-[#ede6d7]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#17191f] font-mono text-xs font-semibold text-[#e2c588]">
                    {idx === 0 ? <Trophy className="h-4 w-4" /> : idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#17191f]">
                      {p.player_name} {p.is_self && "(You)"}
                    </p>
                    <p className="font-mono text-[10px] text-[#665c4b]">
                      {p.completed_rounds}/7 rounds completed
                    </p>
                  </div>
                </div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#17191f]">
                  {p.total_score}
                </p>
              </div>
            ))}
          </div>

          {/* Round-by-round breakdown when 2+ players exist */}
          {roomState.players.length >= 2 && (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#7e6029]/25 font-mono text-[10px] uppercase tracking-wider text-[#665c4b]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Prompt</th>
                    {roomState.players.slice(0, 2).map((p) => (
                      <th key={p.id} className="py-2 pr-3 text-right">
                        {p.player_name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7e6029]/15">
                  {roomState.prompt_ids.map((pid, idx) => {
                    const promptLabel =
                      roomState.game_type === "deep-cut"
                        ? getDeepCutPromptById(pid)?.prompt ?? pid
                        : getSizePromptById(pid)?.title ?? pid;
                    return (
                      <tr key={pid}>
                        <td className="py-2.5 pr-2 font-mono text-[#6e624e]">{idx + 1}</td>
                        <td className="py-2.5 pr-3 font-medium text-[#17191f]">
                          {promptLabel}
                        </td>
                        {roomState.players.slice(0, 2).map((p) => {
                          const sub = roomState.submissions.find(
                            (s) => s.player_id === p.id && s.round_index === idx,
                          );
                          return (
                            <td key={p.id} className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#2c271f]">
                              {sub?.revealed ? (
                                <span>
                                  {sub.score}
                                  <span className="ml-1 text-[10px] text-[#6d6250]">
                                    (
                                    {roomState.game_type === "deep-cut"
                                      ? sub.answer_payload?.label
                                      : sub.answer_payload?.guess != null
                                        ? formatMetricValue(
                                            sub.answer_payload.guess,
                                            sub.answer_payload.unitShort ?? "",
                                          )
                                        : "—"}
                                    )
                                  </span>
                                </span>
                              ) : sub?.submitted ? (
                                <span className="text-[#6d6250]">Locked</span>
                              ) : (
                                "—"
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3 border-t border-[#7e6029]/24 pt-5">
            <Link
              href="/scorecard"
              className="rounded-md bg-[#17191f] px-4 py-2 text-xs font-semibold text-[#efe9dc]"
            >
              View Saved Scorecards
            </Link>
            <button
              type="button"
              onClick={() => {
                playClick();
                setPhase("setup");
              }}
              className="rounded-md border border-[#7e6029]/45 px-4 py-2 text-xs font-semibold text-[#2d271d]"
            >
              Create Another Duel
            </button>
          </div>
        </section>
      )}

      {/* LOCAL PASS & PLAY */}
      {phase === "local-play" && (
        <div className="surface-slate rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 border-b border-[#e2c588]/12 pb-4">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#e2c588]">
              {localTurn === 1 ? p1Name : p2Name}&apos;s Turn
            </span>
            <span className="font-mono text-xs text-[#a6a095]">
              Round {localRoundIdx + 1} / 7
            </span>
          </div>

          {gameType === "deep-cut" ? (
            (() => {
              const p = localDcDeck[localRoundIdx];
              if (!p) return null;
              return (
                <div className="mt-5">
                  <h2 className="font-serif text-2xl font-semibold text-[#efeae0] sm:text-3xl">
                    {p.prompt}
                  </h2>
                  {!roundRevealed && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmitLocalRound(false);
                      }}
                      className="mt-6 space-y-4"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={dcInput}
                        onChange={(e) => setDcInput(e.target.value)}
                        placeholder="Type your rarest answer…"
                        className="surface-recessed w-full rounded-lg px-4 py-3.5 text-base text-[#efeae0]"
                      />
                      <div className="flex justify-between">
                        <button
                          type="button"
                          onClick={() => handleSubmitLocalRound(true)}
                          className="rounded-md border border-white/15 px-3 py-2 text-xs text-[#a6a095]"
                        >
                          Skip
                        </button>
                        <button
                          type="submit"
                          disabled={!dcInput.trim()}
                          className="metal-brass rounded-lg px-6 py-2.5 text-sm font-semibold"
                        >
                          Lock In
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })()
          ) : (
            (() => {
              const p = localSzDeck[localRoundIdx];
              if (!p) return null;
              return (
                <div className="mt-5 space-y-5">
                  <h2 className="font-serif text-2xl font-semibold text-[#efeae0]">
                    {p.question}
                  </h2>
                  <VernierCaliper
                    prompt={p}
                    value={szGuess}
                    onChange={setSzGuess}
                    revealed={Boolean(roundRevealed)}
                    actualValue={roundRevealed ? p.actualValue : undefined}
                  />
                  {!roundRevealed && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSubmitLocalRound(false)}
                        className="metal-brass rounded-lg px-6 py-2.5 text-sm font-semibold"
                      >
                        Lock In Measurement
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )}

          {roundRevealed && (
            <div className="mt-6 flex flex-col gap-3 border-t border-[#e2c588]/12 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9c968a]">
                  {roundRevealed.detail}
                </p>
                <p className="font-serif text-xl font-semibold text-[#efeae0]">
                  {roundRevealed.label}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-mono text-2xl font-semibold text-[#e2c588]">
                  +{roundRevealed.score}
                </span>
                <button
                  type="button"
                  onClick={handleNextLocal}
                  className="metal-brass rounded-lg px-5 py-2.5 text-sm font-semibold"
                >
                  {localRoundIdx >= 6
                    ? localTurn === 1
                      ? `Hand Off to ${p2Name}`
                      : "Reveal Winner"
                    : "Next Round"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LOCAL HANDOFF */}
      {phase === "local-handoff" && (
        <div className="surface-slate mx-auto max-w-lg rounded-xl p-8 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49d56]">
            Turn Complete · Privacy Screen
          </p>
          <h2 className="mt-3 font-serif text-3xl font-semibold text-[#efeae0]">
            Pass the device to {p2Name}
          </h2>
          <p className="mt-2 text-sm text-[#a6a095]">
            {p1Name}&apos;s answers are locked away. {p2Name} now faces the exact same 7 questions.
          </p>
          <button
            type="button"
            onClick={() => {
              playClick();
              setLocalTurn(2);
              setLocalRoundIdx(0);
              setDcInput("");
              setRoundRevealed(null);
              if (gameType === "size-estimator" && localSzDeck[0]) {
                setSzGuess(sliderToValue(localSzDeck[0], 0.5));
              }
              setPhase("local-play");
            }}
            className="metal-brass mt-6 inline-flex items-center gap-2 rounded-lg px-7 py-3 text-sm font-semibold"
          >
            I&apos;m {p2Name} — Start My Turn
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* LOCAL RESULTS */}
      {phase === "local-results" && (() => {
        const p1Total = p1Rounds.reduce((a, b) => a + b.score, 0);
        const p2Total = p2Rounds.reduce((a, b) => a + b.score, 0);
        const winnerName =
          p1Total > p2Total ? p1Name : p2Total > p1Total ? p2Name : "Draw";
        return (
          <section className="surface-cardstock rounded-xl p-6 sm:p-8">
            <div className="border-b border-[#7e6029]/28 pb-5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7e6029]">
                Pass & Play Official Result · Saved Locally
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-[#17191f]">
                {winnerName === "Draw" ? "It's a Tie!" : `${winnerName} Wins!`}
              </h2>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                { name: p1Name, total: p1Total, win: p1Total >= p2Total },
                { name: p2Name, total: p2Total, win: p2Total >= p1Total },
              ].map((pl) => (
                <div
                  key={pl.name}
                  className={`flex items-center justify-between rounded-lg border p-4 ${
                    pl.win
                      ? "border-[#7e6029]/55 bg-[#e6d9be]"
                      : "border-[#7e6029]/22 bg-[#ede6d7]"
                  }`}
                >
                  <span className="text-sm font-semibold text-[#17191f]">{pl.name}</span>
                  <span className="font-mono text-2xl font-semibold tabular-nums text-[#17191f]">
                    {pl.total}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#7e6029]/25 font-mono text-[10px] uppercase tracking-wider text-[#665c4b]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Prompt</th>
                    <th className="py-2 pr-3 text-right">{p1Name}</th>
                    <th className="py-2 text-right">{p2Name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7e6029]/15">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-2 font-mono text-[#6e624e]">{i + 1}</td>
                      <td className="py-2.5 pr-3 font-medium text-[#17191f]">
                        {gameType === "deep-cut"
                          ? localDcDeck[i]?.prompt
                          : localSzDeck[i]?.title}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#17191f]">
                        {p1Rounds[i]?.score ?? 0}{" "}
                        <span className="text-[10px] text-[#6d6250]">
                          ({p1Rounds[i]?.label})
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#17191f]">
                        {p2Rounds[i]?.score ?? 0}{" "}
                        <span className="text-[10px] text-[#6d6250]">
                          ({p2Rounds[i]?.label})
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-[#7e6029]/24 pt-5">
              <button
                type="button"
                onClick={() => setPhase("setup")}
                className="metal-brass rounded-md px-5 py-2 text-xs font-semibold"
              >
                Play Rematch
              </button>
              <Link
                href="/scorecard"
                className="rounded-md bg-[#17191f] px-4 py-2 text-xs font-semibold text-[#efe9dc]"
              >
                All Local Scorecards
              </Link>
            </div>
          </section>
        );
      })()}
    </div>
  );
}
