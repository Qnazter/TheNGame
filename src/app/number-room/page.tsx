"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Crown,
  Dices,
  Edit3,
  Eye,
  EyeOff,
  LogOut,
  MessageSquareQuote,
  QrCode,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { TactileButton } from "@/components/ui/TactileButton";
import { ClientOnly } from "@/components/ClientOnly";
import { isFirebaseConfigured } from "@/lib/firebase";
import {
  createRoom,
  drawUniqueNumber,
  fetchRoomLatest,
  joinRoom,
  kickPlayerFromRoom,
  leaveRoom as leaveRoomRemote,
  resetRoomNumbers,
  setRoomPrompt,
  setRoomRevealed,
  subscribeRoom,
  type RoomState,
} from "@/lib/number-room";
import { DEFAULT_NUMBER_ROOM_PROMPTS } from "@/data/words";
import { fireFestiveConfetti } from "@/lib/confetti";

function getOrCreatePlayerId(): string {
  if (typeof window === "undefined") return "server";
  const key = "then-game:player-id";
  try {
    let existing = window.localStorage.getItem(key);
    if (!existing) {
      existing =
        window.sessionStorage.getItem(key) ??
        `u-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    let existing = window.sessionStorage.getItem(key);
    if (!existing) {
      existing = `u-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(key, existing);
    }
    return existing;
  }
}

const ACTIVE_ROOM_KEY = "then-game:active-room";

function readActiveRoom(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACTIVE_ROOM_KEY);
}

function writeActiveRoom(code: string | null) {
  if (typeof window === "undefined") return;
  if (code) window.sessionStorage.setItem(ACTIVE_ROOM_KEY, code);
  else window.sessionStorage.removeItem(ACTIVE_ROOM_KEY);
}

function NumberRoomInner() {
  const searchParams = useSearchParams();
  const initialRoomParam = searchParams.get("room")?.toUpperCase() ?? "";

  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [mode, setMode] = useState<"join" | "host">(
    initialRoomParam ? "join" : "host"
  );
  const [playerName, setPlayerName] = useState("");
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomParam);
  // Restored from sessionStorage so a page refresh keeps you in the room
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() =>
    readActiveRoom()
  );
  const activeRoomRef = useRef<string | null>(activeRoomCode);
  const [room, setRoom] = useState<RoomState | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Number Roll animation & privacy state
  const [isRolling, setIsRolling] = useState(false);
  const [rollingDisplay, setRollingDisplay] = useState<number | null>(null);
  const [hideMyNumber, setHideMyNumber] = useState(false);
  const [showQr, setShowQr] = useState(true);
  const [copied, setCopied] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [customTopicInput, setCustomTopicInput] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const rollIntervalRef = useRef<number | null>(null);

  const enterRoom = (code: string, initial: RoomState) => {
    activeRoomRef.current = code;
    writeActiveRoom(code);
    setRoom(initial);
    setActiveRoomCode(code);
  };

  const exitRoomLocally = () => {
    activeRoomRef.current = null;
    writeActiveRoom(null);
    if (rollIntervalRef.current) {
      window.clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
    }
    setIsRolling(false);
    setActiveRoomCode(null);
    setRoom(null);
    setRollingDisplay(null);
  };

  useEffect(() => {
    if (!activeRoomCode) return;
    const code = activeRoomCode;
    const kick = (message: string) => {
      activeRoomRef.current = null;
      writeActiveRoom(null);
      setActiveRoomCode(null);
      setRoom(null);
      setRollingDisplay(null);
      setError(message);
    };
    const unsub = subscribeRoom(
      code,
      (nextRoom) => {
        // Ignore late updates after we've intentionally left this room
        if (activeRoomRef.current !== code) return;
        if (!nextRoom) {
          kick(`ห้อง ${code} ถูกปิดหรือไม่มีอยู่แล้ว`);
          return;
        }
        if (!nextRoom.players[playerId]) {
          kick(`คุณไม่ได้อยู่ในห้อง ${code} แล้ว กรุณาเข้าร่วมใหม่`);
          return;
        }
        setRoom(nextRoom);
      },
      (err) => {
        if (activeRoomRef.current !== code) return;
        setError(`การเชื่อมต่อห้องมีปัญหา: ${err.message}`);
      }
    );

    // Resync directly from server when mobile wakes from lock/background or regains network
    const resyncFromServer = () => {
      if (document.visibilityState === "hidden") return;
      if (activeRoomRef.current !== code) return;
      void fetchRoomLatest(code)
        .then((latest) => {
          if (activeRoomRef.current !== code) return;
          if (!latest) {
            kick(`ห้อง ${code} ถูกปิดหรือไม่มีอยู่แล้ว`);
            return;
          }
          if (!latest.players[playerId]) {
            kick(`คุณไม่ได้อยู่ในห้อง ${code} แล้ว กรุณาเข้าร่วมใหม่`);
            return;
          }
          setRoom(latest);
        })
        .catch(() => {});
    };

    document.addEventListener("visibilitychange", resyncFromServer);
    window.addEventListener("online", resyncFromServer);

    return () => {
      unsub();
      document.removeEventListener("visibilitychange", resyncFromServer);
      window.removeEventListener("online", resyncFromServer);
    };
  }, [activeRoomCode, playerId]);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current) {
        window.clearInterval(rollIntervalRef.current);
      }
    };
  }, []);

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined" || !room) return "";
    return `${window.location.origin}/number-room?room=${room.code}`;
  }, [room]);

  const handleCreateRoom = async () => {
    setError(null);
    if (!playerName.trim()) {
      setError("กรุณาใส่ชื่อของคุณก่อนสร้างห้อง");
      return;
    }
    setLoading(true);
    try {
      const created = await createRoom(playerId, playerName);
      enterRoom(created.code, created);
      setShowQr(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "สร้างห้องไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    setError(null);
    setLoading(true);
    try {
      const joined = await joinRoom(roomCodeInput, playerId, playerName);
      enterRoom(joined.code, joined);
      setShowQr(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เข้าห้องไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  const handleDrawNumber = async () => {
    if (!room || isRolling) return;
    setError(null);
    setIsRolling(true);
    setHideMyNumber(false);

    // Start fast rolling effect
    rollIntervalRef.current = window.setInterval(() => {
      setRollingDisplay(Math.floor(Math.random() * 100) + 1);
    }, 55);

    try {
      const [assigned] = await Promise.all([
        drawUniqueNumber(room.code, playerId),
        new Promise((res) => setTimeout(res, 700)),
      ]);
      if (rollIntervalRef.current) {
        window.clearInterval(rollIntervalRef.current);
        rollIntervalRef.current = null;
      }
      setRollingDisplay(assigned);
      // Immediately reflect the drawn number in local room state so it never
      // flashes back to "สุ่มเลขเลย!" if onSnapshot takes a moment to arrive.
      setRoom((prev) => {
        if (!prev || !prev.players[playerId]) return prev;
        return {
          ...prev,
          players: {
            ...prev.players,
            [playerId]: { ...prev.players[playerId], number: assigned },
          },
        };
      });
      fireFestiveConfetti();
    } catch (err) {
      if (rollIntervalRef.current) {
        window.clearInterval(rollIntervalRef.current);
        rollIntervalRef.current = null;
      }
      setRollingDisplay(null);
      setError(err instanceof Error ? err.message : "สุ่มเลขไม่สำเร็จ");
    } finally {
      setIsRolling(false);
    }
  };

  const handleResetAll = async () => {
    if (!room || isSyncing) return;
    setError(null);
    setRollingDisplay(null);
    setIsSyncing(true);
    try {
      await resetRoomNumbers(room.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "รีเซ็ตเลขไม่สำเร็จ");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleReveal = async () => {
    if (!room || isSyncing) return;
    setError(null);
    const next = !room.revealed;
    setIsSyncing(true);
    try {
      await setRoomRevealed(room.code, next);
      if (next) fireFestiveConfetti();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เปิด/ซ่อนเฉลยไม่สำเร็จ");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRandomPrompt = async () => {
    if (!room || isSyncing || DEFAULT_NUMBER_ROOM_PROMPTS.length === 0) return;
    setError(null);
    const currentTopic = room.prompt?.topic;
    const candidates = DEFAULT_NUMBER_ROOM_PROMPTS.filter(
      (p) => p.topic !== currentTopic
    );
    const pool =
      candidates.length > 0 ? candidates : DEFAULT_NUMBER_ROOM_PROMPTS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const nextPrompt = {
      topic: picked.topic,
      lowLabel: picked.lowLabel,
      highLabel: picked.highLabel,
    };
    setIsSyncing(true);
    setRoom((prev) => (prev ? { ...prev, prompt: nextPrompt } : prev));
    try {
      await setRoomPrompt(room.code, nextPrompt);
      setEditingPrompt(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "สุ่มโจทย์ไม่สำเร็จ");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveCustomPrompt = async () => {
    if (!room || isSyncing) return;
    const topic = customTopicInput.trim();
    if (!topic) return;
    setError(null);
    const nextPrompt = {
      topic,
      lowLabel: "1 = น้อยสุด",
      highLabel: "100 = มากสุด",
    };
    setIsSyncing(true);
    setRoom((prev) => (prev ? { ...prev, prompt: nextPrompt } : prev));
    try {
      await setRoomPrompt(room.code, nextPrompt);
      setCustomTopicInput("");
      setEditingPrompt(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกโจทย์ไม่สำเร็จ");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleManualSync = async () => {
    if (!room || isSyncing) return;
    setIsSyncing(true);
    try {
      const latest = await fetchRoomLatest(room.code);
      if (latest) setRoom(latest);
    } catch {
      // Ignore transient refresh errors
    } finally {
      setIsSyncing(false);
    }
  };

  const handleKickPlayer = async (targetId: string) => {
    if (!room || isSyncing || targetId === playerId) return;
    setIsSyncing(true);
    try {
      await kickPlayerFromRoom(room.code, targetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบผู้เล่นไม่สำเร็จ");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(joinUrl || room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const leaveRoom = async () => {
    const code = activeRoomCode;
    exitRoomLocally();
    setError(null);
    if (!code) return;
    try {
      // Remove ourselves so our number frees up; host passes to next player
      await leaveRoomRemote(code, playerId);
    } catch {
      // Leaving is best-effort; local state is already cleared
    }
  };

  useEffect(() => {
    if (!activeRoomCode) return;
    const handlePopState = () => {
      const code = activeRoomRef.current;
      if (!code) return;
      activeRoomRef.current = null;
      writeActiveRoom(null);
      void leaveRoomRemote(code, playerId).catch(() => {});
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [activeRoomCode, playerId]);

  const myPlayer = room?.players[playerId];
  const isHost = room?.hostId === playerId;
  const playersList = room
    ? Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt)
    : [];
  const displayedNumber = isRolling
    ? rollingDisplay
    : myPlayer?.number ?? null;

  return (
    <main className="flex flex-1 flex-col gap-5">
      <PageHeader
        title="ลำดับวัดใจ"
        subtitle="Unique Number Room · 1–100"
        onBack={leaveRoom}
        rightAction={
          room ? (
            <button
              onClick={leaveRoom}
              className="flex h-10 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161820] px-3 text-xs text-zinc-300 active:scale-95 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>ออกห้อง</span>
            </button>
          ) : null
        }
      />

      {/* Connection Mode Indicator */}
      <div
        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2 text-xs ${
          isFirebaseConfigured
            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
            : "border-amber-500/25 bg-amber-500/10 text-amber-200"
        }`}
      >
        <div className="flex items-center gap-2">
          {isFirebaseConfigured ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span>
            {isFirebaseConfigured
              ? "เชื่อมต่อ Firebase Realtime แล้ว"
              : "Demo Mode (ซิงก์ข้ามแท็บในเครื่องเดียวกัน)"}
          </span>
        </div>
        {!isFirebaseConfigured && (
          <span className="font-mono text-[10px] opacity-80">.env.local</span>
        )}
      </div>

      {activeRoomCode && !room ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
          กำลังเชื่อมต่อห้อง {activeRoomCode}...
        </div>
      ) : !room ? (
        /* Lobby: Create or Join */
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Switch Tabs */}
            <div className="grid grid-cols-2 gap-1.5 rounded-full border border-white/[0.08] bg-[#12141A] p-1.5">
              <button
                onClick={() => {
                  setMode("host");
                  setError(null);
                }}
                className={`h-10 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  mode === "host"
                    ? "bg-[#7DD3FC] text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                สร้างห้อง (Host)
              </button>
              <button
                onClick={() => {
                  setMode("join");
                  setError(null);
                }}
                className={`h-10 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  mode === "join"
                    ? "bg-[#D8B4FE] text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                เข้าห้อง (Player)
              </button>
            </div>

            <GlassCard className="space-y-4">
              {mode === "join" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    รหัสห้อง (Room Code)
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={roomCodeInput}
                    onChange={(e) =>
                      setRoomCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="เช่น XMAS7"
                    className="h-13 w-full rounded-2xl border border-white/12 bg-white/5 px-4 text-center font-mono text-xl font-bold uppercase tracking-widest text-zinc-50 placeholder:text-sm placeholder:font-sans placeholder:tracking-normal placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  ชื่อของคุณ
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" &&
                    (mode === "host" ? handleCreateRoom() : handleJoinRoom())
                  }
                  placeholder="ใส่ชื่อเล่นให้เพื่อนจำง่าย..."
                  className="h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}
            </GlassCard>
          </div>

          <TactileButton
            variant={mode === "host" ? "emerald" : "primary"}
            size="xl"
            disabled={loading}
            onClick={mode === "host" ? handleCreateRoom : handleJoinRoom}
            className="w-full"
          >
            <span>
              {loading
                ? "กำลังเชื่อมต่อ..."
                : mode === "host"
                ? "สร้างห้องและรับ QR Code"
                : "เข้าร่วมห้อง"}
            </span>
          </TactileButton>
        </div>
      ) : (
        /* Inside Room */
        <div className="flex flex-1 flex-col gap-4">
          {/* Room Header + QR Toggle */}
          <GlassCard className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  รหัสห้อง · รอบที่ {room.round}
                </div>
                <div className="font-mono text-2xl font-bold tracking-widest text-zinc-50">
                  {room.code}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyCode}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-xs text-zinc-200 active:scale-95 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}</span>
                </button>
                <button
                  onClick={() => setShowQr((q) => !q)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-zinc-200 active:scale-95 cursor-pointer"
                  aria-label="แสดง/ซ่อน QR Code"
                >
                  <QrCode className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showQr && joinUrl && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white p-4 text-zinc-900">
                <QRCodeSVG value={joinUrl} size={156} />
                <p className="text-[11px] font-medium text-zinc-600">
                  ให้เพื่อนสแกนเพื่อเข้าห้อง {room.code}
                </p>
              </div>
            )}
          </GlassCard>

          {/* Synced Round Prompt */}
          <GlassCard className="space-y-3 border-[#7DD3FC]/25">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
                <MessageSquareQuote className="h-3.5 w-3.5" />
                <span>โจทย์รอบนี้ (1 → 100)</span>
              </span>
              <div className="flex items-center gap-1.5">
                {isHost ? (
                  <>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => setEditingPrompt((v) => !v)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-white/[0.08] bg-[#161820] px-2.5 text-[11px] font-medium text-zinc-300 active:scale-95 cursor-pointer disabled:opacity-40"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>พิมพ์เอง</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={handleRandomPrompt}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#7DD3FC] px-3 text-[11px] font-semibold text-zinc-950 active:scale-95 cursor-pointer disabled:opacity-40"
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>สุ่มโจทย์</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={handleManualSync}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-white/[0.08] bg-[#161820] px-2.5 text-[11px] font-medium text-zinc-300 active:scale-95 cursor-pointer disabled:opacity-40"
                    aria-label="ซิงก์โจทย์ล่าสุด"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`}
                    />
                    <span>รีเฟรช</span>
                  </button>
                )}
              </div>
            </div>

            {editingPrompt && isHost && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTopicInput}
                  onChange={(e) => setCustomTopicInput(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && handleSaveCustomPrompt()
                  }
                  placeholder="พิมพ์โจทย์ที่ต้องการ เช่น เมนูที่ชอบ..."
                  className="h-10 flex-1 rounded-xl border border-white/12 bg-white/5 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#7DD3FC]/60 focus:outline-none"
                />
                <TactileButton
                  variant="emerald"
                  size="sm"
                  onClick={handleSaveCustomPrompt}
                  className="h-10 px-3 text-xs"
                >
                  ใช้โจทย์นี้
                </TactileButton>
              </div>
            )}

            {room.prompt ? (
              <div className="space-y-2">
                <div className="text-base font-bold leading-snug text-zinc-50">
                  {room.prompt.topic}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 font-medium text-rose-300">
                    {room.prompt.lowLabel}
                  </span>
                  <span className="rounded-full bg-[#86EFAC]/15 px-2.5 py-0.5 font-medium text-[#86EFAC]">
                    {room.prompt.highLabel}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-400">
                {isHost
                  ? "กด \"สุ่มโจทย์\" ด้านบนเพื่อตั้งโจทย์ให้ทุกคนในห้อง"
                  : "รอ Host สุ่มโจทย์รอบนี้..."}
              </p>
            )}
          </GlassCard>

          {/* My Number Card */}
          <GlassCard className="flex flex-col items-center justify-center gap-4 border-emerald-500/25 bg-gradient-to-b from-emerald-500/12 to-white/[0.03] py-7 text-center">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <span>เลขของคุณ ({myPlayer?.name})</span>
              {isHost && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  <Crown className="h-3 w-3" />
                  Host
                </span>
              )}
            </div>

            {displayedNumber !== null ? (
              <div className="space-y-3">
                <div className="font-mono text-7xl font-bold tracking-tight text-zinc-50">
                  {hideMyNumber && !isRolling ? "••" : displayedNumber}
                </div>
                {!isRolling && (
                  <button
                    onClick={() => setHideMyNumber((h) => !h)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-4 py-1.5 text-xs font-medium text-zinc-200 active:scale-95 cursor-pointer"
                  >
                    {hideMyNumber ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>แสดงเลขของฉัน</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>ซ่อนเลข (กันคนแอบดู)</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="w-full max-w-[260px] space-y-3">
                <p className="text-sm text-zinc-400">
                  กดปุ่มด้านล่างเพื่อรับเลข 1–100 แบบไม่ซ้ำใครในห้อง
                </p>
                <TactileButton
                  variant="emerald"
                  size="xl"
                  onClick={handleDrawNumber}
                  disabled={isRolling}
                  className="w-full"
                >
                  <Dices className="h-6 w-6" />
                  <span>สุ่มเลขเลย!</span>
                </TactileButton>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}
          </GlassCard>

          {/* Host Controls */}
          {isHost && (
            <div className="grid grid-cols-2 gap-2.5">
              <TactileButton
                variant={room.revealed ? "secondary" : "primary"}
                size="md"
                disabled={isSyncing}
                onClick={handleToggleReveal}
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {room.revealed ? "ซ่อนเฉลย" : "เปิดเฉลยทุกคน"}
                </span>
              </TactileButton>
              <TactileButton
                variant="secondary"
                size="md"
                disabled={isSyncing}
                onClick={handleResetAll}
              >
                <RotateCcw className="h-4 w-4" />
                <span>รีเซ็ตเลขทั้งห้อง</span>
              </TactileButton>
            </div>
          )}

          {/* Players in Room */}
          <GlassCard className="space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                <span>ผู้เล่นในห้อง ({playersList.length} คน)</span>
              </span>
              {room.revealed && (
                <span className="text-emerald-300">เปิดเฉลยแล้ว</span>
              )}
            </div>
            <div className="space-y-2">
              {playersList.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-zinc-100">{p.name}</span>
                    {p.id === room.hostId && (
                      <Crown className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    {p.id === playerId && (
                      <span className="text-[11px] text-zinc-500">(คุณ)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {room.revealed ? (
                      <span className="font-mono text-base font-bold text-emerald-300">
                        {p.number ?? "-"}
                      </span>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs ${
                          p.number !== null
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-white/8 text-zinc-500"
                        }`}
                      >
                        {p.number !== null ? "สุ่มแล้ว" : "รอสุ่ม"}
                      </span>
                    )}
                    {isHost && p.id !== playerId && (
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => handleKickPlayer(p.id)}
                        aria-label={`ลบ ${p.name} ออกจากห้อง`}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </main>
  );
}

export default function NumberRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
          กำลังโหลดห้อง...
        </div>
      }
    >
      <ClientOnly>
        <NumberRoomInner />
      </ClientOnly>
    </Suspense>
  );
}
