"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, Reorder, useDragControls } from "framer-motion";
import {
  BookmarkPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderHeart,
  Ghost,
  GripVertical,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Timer,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ClientOnly } from "@/components/ClientOnly";
import { GlassCard } from "@/components/ui/GlassCard";
import { TactileButton } from "@/components/ui/TactileButton";
import { type UndercoverPair } from "@/data/words";
import {
  loadFriendTemplates,
  loadLastPlayers,
  loadSavedFriends,
  loadUndercoverPairs,
  saveFriendTemplates,
  saveLastPlayers,
  saveSavedFriends,
  type FriendGroupTemplate,
} from "@/lib/storage";
import { shuffleArray } from "@/lib/utils";
import { fireFestiveConfetti } from "@/lib/confetti";

type Phase = "setup" | "pass" | "discuss" | "reveal";
type Role = "civilian" | "undercover" | "mr-white";
type Winner = "civilian" | "undercover" | "mr-white";

const DEFAULT_DISCUSS_SECONDS = 180;

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

function normalizeGuess(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}

interface AssignedPlayer {
  id: string;
  name: string;
  role: Role;
  word: string | null;
  eliminated: boolean;
}

function SeatRow({
  name,
  index,
  onRemove,
}: {
  name: string;
  index: number;
  onRemove: () => void;
}) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={name}
      dragListener={false}
      dragControls={dragControls}
      whileDrag={{
        scale: 1.02,
        boxShadow: "0 12px 30px rgba(0, 0, 0, 0.45)",
      }}
      className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-zinc-900/90 px-3 py-2.5 text-sm text-zinc-100 select-none"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onPointerDown={(e) => dragControls.start(e)}
          className="flex h-8 w-8 shrink-0 touch-none items-center justify-center rounded-xl text-zinc-400 hover:bg-white/8 hover:text-zinc-200 cursor-grab active:cursor-grabbing"
          aria-label={`ลากเพื่อสลับลำดับของ ${name}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/8 font-mono text-xs font-semibold text-zinc-400">
          {index + 1}
        </span>
        <span className="truncate font-medium">{name}</span>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
        aria-label={`ลบ ${name}`}
      >
        <X className="h-4 w-4" />
      </button>
    </Reorder.Item>
  );
}

export default function UndercoverPage() {
  return (
    <ClientOnly>
      <UndercoverGame />
    </ClientOnly>
  );
}

function UndercoverGame() {
  const [pairs] = useState<UndercoverPair[]>(() => loadUndercoverPairs());
  const [playerNames, setPlayerNames] = useState<string[]>(() =>
    uniqueNames(loadLastPlayers())
  );
  const [savedFriends, setSavedFriends] = useState<string[]>(() =>
    loadSavedFriends()
  );
  const [templates, setTemplates] = useState<FriendGroupTemplate[]>(() =>
    loadFriendTemplates()
  );
  const [nameInput, setNameInput] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [customCivilian, setCustomCivilian] = useState("");
  const [customUndercover, setCustomUndercover] = useState("");
  const [hideCustomInputs, setHideCustomInputs] = useState(false);
  const [showTemplateSave, setShowTemplateSave] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState("");
  const [undercoverCount, setUndercoverCount] = useState(1);
  const [enableMrWhite, setEnableMrWhite] = useState(false);

  const [phase, setPhase] = useState<Phase>("setup");
  const [activePair, setActivePair] = useState<UndercoverPair | null>(null);
  const [players, setPlayers] = useState<AssignedPlayer[]>([]);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [isWordRevealed, setIsWordRevealed] = useState(false);

  // Discussion timer (default 3 mins = 180s)
  const [discussSeconds, setDiscussSeconds] = useState(DEFAULT_DISCUSS_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);

  // Mr. White last-chance guess
  const [mrWhiteGuessId, setMrWhiteGuessId] = useState<string | null>(null);
  const [mrWhiteGuessInput, setMrWhiteGuessInput] = useState("");
  const [mrWhiteWon, setMrWhiteWon] = useState(false);
  const [mrWhiteGuessResult, setMrWhiteGuessResult] = useState<
    "correct" | "wrong" | null
  >(null);

  const aliveCivilians = players.filter(
    (p) => !p.eliminated && p.role === "civilian"
  ).length;
  const aliveImpostors = players.filter(
    (p) => !p.eliminated && p.role !== "civilian"
  ).length;
  const winner: Winner | null =
    players.length === 0 || mrWhiteGuessId
      ? null
      : mrWhiteWon
      ? "mr-white"
      : aliveImpostors === 0
      ? "civilian"
      : aliveCivilians <= 1
      ? "undercover"
      : null;

  const timerActive =
    phase === "discuss" && timerRunning && discussSeconds > 0 && !winner;

  useEffect(() => {
    if (!timerActive) return;
    const id = window.setInterval(() => {
      setDiscussSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive]);

  // Haptic nudge when the discussion timer runs out
  useEffect(() => {
    if (phase === "discuss" && discussSeconds === 0) {
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [phase, discussSeconds]);

  const mrWhiteActive = enableMrWhite && playerNames.length >= 4;
  const maxSpecialRoles = Math.max(1, playerNames.length - 2);
  const effectiveUndercoverMax = Math.max(
    1,
    maxSpecialRoles - (mrWhiteActive ? 1 : 0)
  );
  const displayedUndercoverCount = Math.min(
    undercoverCount,
    effectiveUndercoverMax
  );

  const updatePlayerNames = (updater: (prev: string[]) => string[]) => {
    setPlayerNames((prev) => {
      const next = updater(prev);
      saveLastPlayers(next);
      return next;
    });
  };

  const rememberFriend = (name: string) => {
    if (/^ผู้เล่น \d+$/.test(name)) return;
    setSavedFriends((prev) => {
      if (prev.includes(name)) return prev;
      const next = [name, ...prev];
      saveSavedFriends(next);
      return next;
    });
  };

  const addPlayer = (customName?: string) => {
    const trimmed = (customName ?? nameInput).trim();
    if (!trimmed) return;
    if (playerNames.includes(trimmed)) {
      setNameError(`มีชื่อ "${trimmed}" ในวงแล้ว — ลองเติมนามสกุลหรือเลขต่อท้าย`);
      return;
    }
    setNameError(null);
    rememberFriend(trimmed);
    updatePlayerNames((prev) =>
      prev.includes(trimmed) ? prev : [...prev, trimmed]
    );
    if (!customName) setNameInput("");
  };

  const removePlayer = (index: number) => {
    updatePlayerNames((prev) => prev.filter((_, i) => i !== index));
  };

  const handleReorder = (nextOrder: string[]) => {
    updatePlayerNames(() => uniqueNames(nextOrder));
  };

  const removeSavedFriend = (friend: string) => {
    setSavedFriends((prev) => {
      const next = prev.filter((f) => f !== friend);
      saveSavedFriends(next);
      return next;
    });
  };

  const handleSaveTemplate = () => {
    const name = templateNameInput.trim();
    if (!name || playerNames.length === 0) return;
    const newTemplate: FriendGroupTemplate = {
      id: `tpl-${Date.now()}`,
      name,
      members: uniqueNames(playerNames),
    };
    const next = [newTemplate, ...templates];
    setTemplates(next);
    saveFriendTemplates(next);
    playerNames.forEach(rememberFriend);
    setTemplateNameInput("");
    setShowTemplateSave(false);
  };

  const handleApplyTemplate = (tpl: FriendGroupTemplate) => {
    setNameError(null);
    updatePlayerNames(() => uniqueNames(tpl.members));
  };

  const handleDeleteTemplate = (id: string) => {
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    saveFriendTemplates(next);
  };

  const availableSavedFriends = savedFriends.filter(
    (f) => !playerNames.includes(f)
  );

  const hasCustomCivilian = customCivilian.trim().length > 0;
  const hasCustomUndercover = customUndercover.trim().length > 0;
  const isCustomPairReady = hasCustomCivilian && hasCustomUndercover;
  const isCustomPairIncomplete =
    (hasCustomCivilian || hasCustomUndercover) && !isCustomPairReady;

  const startGame = () => {
    if (playerNames.length < 3 || isCustomPairIncomplete) return;
    if (!isCustomPairReady && pairs.length === 0) return;

    let chosenPair: UndercoverPair;
    let civilianWord: string;
    let undercoverWord: string;

    if (isCustomPairReady) {
      civilianWord = customCivilian.trim();
      undercoverWord = customUndercover.trim();
      chosenPair = {
        id: "custom",
        civilian: civilianWord,
        undercover: undercoverWord,
        category: "กำหนดเอง",
      };
    } else {
      chosenPair = pairs[Math.floor(Math.random() * pairs.length)];
      // Randomly swap which word is civilian vs undercover for replayability
      const swap = Math.random() < 0.5;
      civilianWord = swap ? chosenPair.undercover : chosenPair.civilian;
      undercoverWord = swap ? chosenPair.civilian : chosenPair.undercover;
    }

    const actualUcCount = displayedUndercoverCount;
    const includeMrWhite = mrWhiteActive;

    const roles: Role[] = [];
    for (let i = 0; i < actualUcCount; i++) roles.push("undercover");
    if (includeMrWhite) roles.push("mr-white");
    while (roles.length < playerNames.length) roles.push("civilian");

    const shuffledRoles = shuffleArray(roles);
    const assigned: AssignedPlayer[] = playerNames.map((name, idx) => {
      const role = shuffledRoles[idx];
      return {
        id: `p-${idx}-${Date.now()}`,
        name,
        role,
        word:
          role === "civilian"
            ? civilianWord
            : role === "undercover"
            ? undercoverWord
            : null,
        eliminated: false,
      };
    });

    setActivePair({
      ...chosenPair,
      civilian: civilianWord,
      undercover: undercoverWord,
    });
    setPlayers(assigned);
    setCurrentTurn(0);
    setIsWordRevealed(false);
    setDiscussSeconds(DEFAULT_DISCUSS_SECONDS);
    setTimerRunning(false);
    setMrWhiteGuessId(null);
    setMrWhiteGuessInput("");
    setMrWhiteWon(false);
    setMrWhiteGuessResult(null);
    setPhase("pass");
  };

  const handleNextPlayer = () => {
    setIsWordRevealed(false);
    if (currentTurn + 1 >= players.length) {
      setPhase("discuss");
      setTimerRunning(true);
    } else {
      setCurrentTurn((prev) => prev + 1);
    }
  };

  const toggleEliminate = (id: string) => {
    const target = players.find((p) => p.id === id);
    if (!target) return;
    const willEliminate = !target.eliminated;
    setPlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, eliminated: willEliminate } : p))
    );
    if (target.role === "mr-white") {
      if (willEliminate) {
        // Mr. White gets one chance to guess the civilian word
        setMrWhiteGuessId(id);
        setMrWhiteGuessInput("");
        setMrWhiteGuessResult(null);
      } else {
        setMrWhiteWon(false);
        setMrWhiteGuessResult(null);
      }
    }
  };

  const submitMrWhiteGuess = (skip = false) => {
    if (!activePair) return;
    const correct =
      !skip &&
      normalizeGuess(mrWhiteGuessInput).length > 0 &&
      normalizeGuess(mrWhiteGuessInput) === normalizeGuess(activePair.civilian);
    setMrWhiteWon(correct);
    setMrWhiteGuessResult(correct ? "correct" : "wrong");
    setMrWhiteGuessId(null);
    if (correct) fireFestiveConfetti();
  };

  const handleRevealAll = () => {
    setTimerRunning(false);
    setPhase("reveal");
    fireFestiveConfetti();
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const currentPlayer = players[currentTurn];
  const mrWhiteGuessPlayer = players.find((p) => p.id === mrWhiteGuessId);

  const winnerLabel: Record<Winner, string> = {
    civilian: "ฝ่าย Civilian ชนะ! จับสายลับได้ครบทุกคน",
    undercover: "ฝ่ายสายลับชนะ! Civilian เหลือไม่พอแล้ว",
    "mr-white": "Mr. White ชนะ! ทายคำลับถูก",
  };

  return (
    <main className="flex flex-1 flex-col">
      <PageHeader
        title="Undercover"
        subtitle="Pass & Play · จับผิดสายลับ"
        badge={mrWhiteActive ? "+ Mr. White" : undefined}
      />

      {phase === "setup" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Friend Group Templates */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <FolderHeart className="h-3.5 w-3.5" />
                  <span>Template กลุ่มเพื่อน</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowTemplateSave((v) => !v)}
                  disabled={playerNames.length === 0}
                  className="flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-transform active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>บันทึกกลุ่มนี้</span>
                </button>
              </div>

              {showTemplateSave && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={templateNameInput}
                    onChange={(e) => setTemplateNameInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSaveTemplate()}
                    placeholder="ตั้งชื่อกลุ่ม เช่น แก๊งคริสต์มาส..."
                    className="h-10 flex-1 rounded-xl border border-emerald-500/40 bg-white/5 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />
                  <TactileButton
                    variant="emerald"
                    size="sm"
                    onClick={handleSaveTemplate}
                    className="h-10 px-3 text-xs"
                  >
                    บันทึก
                  </TactileButton>
                </div>
              )}

              {templates.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs text-zinc-200"
                    >
                      <button
                        type="button"
                        onClick={() => handleApplyTemplate(tpl)}
                        className="font-medium hover:text-emerald-300 cursor-pointer"
                      >
                        {tpl.name}{" "}
                        <span className="text-zinc-500">
                          ({tpl.members.length})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                        aria-label={`ลบกลุ่ม ${tpl.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                !showTemplateSave && (
                  <p className="text-[11px] text-zinc-500">
                    ยังไม่มี Template — ใส่ชื่อเพื่อนแล้วกด &ldquo;บันทึกกลุ่มนี้&rdquo; เพื่อใช้ซ้ำรอบหน้าได้
                  </p>
                )
              )}
            </section>

            {/* Players List & Seat Order */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Users className="h-3.5 w-3.5" />
                  <span>ลำดับที่นั่งผู้เล่น ({playerNames.length} คน)</span>
                </label>
                <span className="text-xs text-zinc-500">
                  {playerNames.length < 3
                    ? "ต้องมีอย่างน้อย 3 คน"
                    : "ลากที่ไอคอน ⋮⋮ เพื่อเรียงที่นั่ง"}
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && addPlayer()}
                  placeholder="พิมพ์ชื่อเพื่อนแล้วกดเพิ่ม..."
                  className="h-12 flex-1 rounded-2xl border border-white/12 bg-white/5 px-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
                />
                <TactileButton
                  variant="emerald"
                  size="md"
                  onClick={() => addPlayer()}
                  className="px-4"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>เพิ่ม</span>
                </TactileButton>
              </div>

              {nameError && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {nameError}
                </p>
              )}

              {/* Saved Friends Quick-Pick */}
              {availableSavedFriends.length > 0 && (
                <div className="space-y-1.5 pt-0.5">
                  <span className="text-[11px] text-zinc-500">
                    เพื่อนที่เคยบันทึกไว้ (แตะเพื่อเพิ่มเข้าวง):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {availableSavedFriends.map((friend) => (
                      <div
                        key={friend}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200"
                      >
                        <button
                          type="button"
                          onClick={() => addPlayer(friend)}
                          className="inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>{friend}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSavedFriend(friend)}
                          className="ml-0.5 text-emerald-300/60 hover:text-rose-300 cursor-pointer"
                          aria-label={`ลบ ${friend} จากรายชื่อที่บันทึก`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Seat Order Drag-to-Reorder List */}
              <Reorder.Group
                axis="y"
                values={playerNames}
                onReorder={handleReorder}
                className="space-y-1.5 pt-1"
              >
                {playerNames.map((name, idx) => (
                  <SeatRow
                    key={name}
                    name={name}
                    index={idx}
                    onRemove={() => removePlayer(idx)}
                  />
                ))}
              </Reorder.Group>
            </section>

            {/* Roles Configuration */}
            <GlassCard className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-zinc-100">
                    จำนวน Undercover
                  </div>
                  <div className="text-xs text-zinc-400">
                    ผู้เล่นที่ได้คำศัพท์ใกล้เคียงกัน
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() =>
                      setUndercoverCount((c) =>
                        Math.max(1, Math.min(c, effectiveUndercoverMax) - 1)
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-zinc-200 active:scale-95 cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-mono text-lg font-bold text-zinc-50">
                    {displayedUndercoverCount}
                  </span>
                  <button
                    onClick={() =>
                      setUndercoverCount((c) =>
                        Math.min(effectiveUndercoverMax, c + 1)
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-zinc-200 active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="h-px bg-white/10" />

              {/* Mr. White Toggle */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-200">
                    <Ghost className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-zinc-100">
                      เปิดโหมด Mr. White
                    </div>
                    <div className="text-xs text-zinc-400">
                      เพิ่มผู้เล่น 1 คนที่ไม่ได้รับคำศัพท์เลย (แนะนำ 4+ คน)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={mrWhiteActive}
                  disabled={playerNames.length < 4}
                  onClick={() => setEnableMrWhite((v) => !v)}
                  className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer disabled:opacity-40 ${
                    mrWhiteActive
                      ? "bg-[#86EFAC]"
                      : "bg-[#1A1D26]"
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      mrWhiteActive
                        ? "translate-x-5"
                        : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </GlassCard>

            {/* Custom Word Pair (No Random) */}
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  ใส่คู่คำเอง (ไม่ต้องสุ่ม)
                </span>
                <div className="flex items-center gap-2">
                  {(hasCustomCivilian || hasCustomUndercover) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomCivilian("");
                        setCustomUndercover("");
                      }}
                      className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      ล้างคำ
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHideCustomInputs((v) => !v)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 cursor-pointer"
                    aria-label={hideCustomInputs ? "แสดงคำที่พิมพ์" : "ซ่อนคำที่พิมพ์"}
                  >
                    {hideCustomInputs ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#86EFAC]">
                    คำ Civilian
                  </label>
                  <input
                    type={hideCustomInputs ? "password" : "text"}
                    value={customCivilian}
                    onChange={(e) => setCustomCivilian(e.target.value)}
                    placeholder="คนส่วนใหญ่..."
                    className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-[#86EFAC]/60 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-rose-300">
                    คำ Undercover
                  </label>
                  <input
                    type={hideCustomInputs ? "password" : "text"}
                    value={customUndercover}
                    onChange={(e) => setCustomUndercover(e.target.value)}
                    placeholder="สายลับ..."
                    className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-rose-400/60 focus:outline-none"
                  />
                </div>
              </div>

              <p className="text-[11px] text-zinc-500">
                {isCustomPairIncomplete
                  ? "กรุณาใส่คำให้ครบทั้ง 2 ช่อง หรือกดล้างคำเพื่อสุ่มจากคลัง"
                  : isCustomPairReady
                  ? "พร้อมเล่นด้วยคู่คำที่กำหนดเอง"
                  : "เว้นว่างไว้เพื่อสุ่มคู่คำจากคลัง 80 คู่"}
              </p>
            </GlassCard>
          </div>

          <TactileButton
            variant="emerald"
            size="xl"
            disabled={
              playerNames.length < 3 ||
              isCustomPairIncomplete ||
              (!isCustomPairReady && pairs.length === 0)
            }
            onClick={startGame}
            className="w-full"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>
              {isCustomPairReady ? "แจกคำที่กำหนดเลย" : "แจกคำลับเลย"}
            </span>
          </TactileButton>
        </div>
      )}

      {phase === "pass" && currentPlayer && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>
              คนที่ {currentTurn + 1} / {players.length}
            </span>
            <span>ห้ามให้คนข้างๆ แอบดู!</span>
          </div>

          <div className="flex flex-1 items-center justify-center">
            <AnimatePresence mode="wait">
              {!isWordRevealed ? (
                <motion.div
                  key={`hidden-${currentPlayer.id}`}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full"
                >
                  <GlassCard className="flex min-h-[280px] flex-col items-center justify-center gap-5 border-white/15 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                      <EyeOff className="h-8 w-8" />
                    </div>
                    <div>
                      <p className="text-sm text-zinc-400">ถึงตาของ</p>
                      <h2 className="mt-1 text-3xl font-bold text-zinc-50">
                        {currentPlayer.name}
                      </h2>
                    </div>
                    <TactileButton
                      variant="primary"
                      size="lg"
                      onClick={() => setIsWordRevealed(true)}
                      className="w-full max-w-[240px]"
                    >
                      <Eye className="h-5 w-5" />
                      <span>แตะเพื่อเปิดดูคำลับ</span>
                    </TactileButton>
                  </GlassCard>
                </motion.div>
              ) : (
                <motion.div
                  key={`shown-${currentPlayer.id}`}
                  initial={{ opacity: 0, rotateX: -12, scale: 0.96 }}
                  animate={{ opacity: 1, rotateX: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full"
                >
                  <GlassCard className="flex min-h-[280px] flex-col items-center justify-center gap-4 border-rose-500/35 bg-gradient-to-b from-rose-600/15 to-white/[0.03] text-center">
                    {currentPlayer.role === "mr-white" ? (
                      <>
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-zinc-100">
                          <Ghost className="h-7 w-7" />
                        </div>
                        <span className="rounded-full border border-rose-500/30 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-200">
                          คุณคือ Mr. White
                        </span>
                        <h2 className="text-3xl font-bold text-zinc-50">
                          ไม่มีคำศัพท์!
                        </h2>
                        <p className="max-w-xs text-xs leading-relaxed text-zinc-300">
                          ฟังเพื่อนใบ้แล้วเนียนตามน้ำให้รอด ถ้าโดนจับได้ยังมีโอกาสเดาคำลับ!
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                          คำลับของคุณ ({currentPlayer.name})
                        </p>
                        <h2 className="break-words text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
                          {currentPlayer.word}
                        </h2>
                        <p className="text-xs text-zinc-400">
                          จำคำนี้ไว้ให้ดี แล้วกดปิดก่อนส่งเครื่องต่อ
                        </p>
                      </>
                    )}
                  </GlassCard>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <TactileButton
            variant={isWordRevealed ? "emerald" : "secondary"}
            size="xl"
            disabled={!isWordRevealed}
            onClick={handleNextPlayer}
            className="w-full"
          >
            <EyeOff className="h-5 w-5" />
            <span>
              {currentTurn + 1 >= players.length
                ? "ซ่อนคำและเริ่มคุยกัน!"
                : "ซ่อนคำและส่งให้คนถัดไป"}
            </span>
          </TactileButton>
        </div>
      )}

      {phase === "discuss" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-4">
            {winner && (
              <GlassCard className="space-y-3 border-amber-400/40 bg-amber-500/10 text-center">
                <div className="flex items-center justify-center gap-2 text-sm font-bold text-amber-200">
                  <Sparkles className="h-4 w-4" />
                  <span>{winnerLabel[winner]}</span>
                </div>
                <TactileButton
                  variant="primary"
                  size="md"
                  onClick={handleRevealAll}
                  className="w-full"
                >
                  ดูเฉลยทั้งหมด
                </TactileButton>
              </GlassCard>
            )}

            {mrWhiteGuessResult === "wrong" && !winner && (
              <p className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-center text-xs text-zinc-300">
                Mr. White ทายผิด — เกมดำเนินต่อ
              </p>
            )}

            {/* Discussion Timer */}
            <GlassCard className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                  <Timer className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-zinc-400">
                    {discussSeconds === 0 ? "หมดเวลา! โหวตได้เลย" : "เวลาพูดคุย & โหวต"}
                  </div>
                  <div
                    className={`font-mono text-2xl font-bold ${
                      discussSeconds === 0
                        ? "animate-pulse text-rose-400"
                        : discussSeconds <= 15
                        ? "text-rose-400"
                        : "text-zinc-50"
                    }`}
                  >
                    {formatTime(discussSeconds)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setTimerRunning((r) => !r)}
                  disabled={discussSeconds === 0 || !!winner}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/8 text-zinc-100 active:scale-95 cursor-pointer disabled:opacity-40"
                  aria-label={timerActive ? "หยุดเวลา" : "เดินเวลา"}
                >
                  {timerActive ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={() => {
                    setDiscussSeconds((s) => s + 60);
                    setTimerRunning(true);
                  }}
                  disabled={!!winner}
                  className="h-10 rounded-xl border border-white/12 bg-white/8 px-3 text-xs font-medium text-zinc-200 active:scale-95 cursor-pointer disabled:opacity-40"
                >
                  +1 นาที
                </button>
              </div>
            </GlassCard>

            {/* Vote / Eliminate Players */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  แตะชื่อเพื่อนเพื่อโหวตออก (ดูบทบาททันที)
                </h3>
              </div>
              <div className="space-y-2">
                {players.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => toggleEliminate(p.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-transform active:scale-[0.98] cursor-pointer ${
                      p.eliminated
                        ? "border-rose-500/30 bg-rose-950/30 text-zinc-400"
                        : "border-white/10 bg-white/[0.04] text-zinc-100 hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {p.eliminated ? (
                        <ShieldAlert className="h-5 w-5 text-rose-400" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      )}
                      <span
                        className={`font-medium ${
                          p.eliminated ? "line-through" : ""
                        }`}
                      >
                        {p.name}
                      </span>
                    </div>
                    {p.eliminated ? (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.role === "undercover"
                            ? "bg-rose-500/25 text-rose-200"
                            : p.role === "mr-white"
                            ? "bg-zinc-200/20 text-zinc-100"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {p.role === "undercover"
                          ? "Undercover!"
                          : p.role === "mr-white"
                          ? "Mr. White!"
                          : "Civilian"}
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-500">ยังอยู่ในเกม</span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <TactileButton
            variant="primary"
            size="xl"
            onClick={handleRevealAll}
            className="w-full"
          >
            <Sparkles className="h-5 w-5" />
            <span>จบเกม · เปิดเฉลยทั้งหมด</span>
          </TactileButton>
        </div>
      )}

      {phase === "reveal" && activePair && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-4">
            {winner && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-center text-sm font-bold text-amber-200">
                {winnerLabel[winner]}
              </div>
            )}
            <GlassCard className="space-y-3 border-emerald-500/25">
              <div className="text-center text-xs font-semibold uppercase tracking-wider text-zinc-400">
                เฉลยคำศัพท์รอบนี้ ({activePair.category})
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                  <div className="text-[11px] font-medium text-emerald-300">
                    คำของ Civilian
                  </div>
                  <div className="mt-1 text-lg font-bold text-zinc-50">
                    {activePair.civilian}
                  </div>
                </div>
                <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-3">
                  <div className="text-[11px] font-medium text-rose-300">
                    คำของ Undercover
                  </div>
                  <div className="mt-1 text-lg font-bold text-zinc-50">
                    {activePair.undercover}
                  </div>
                </div>
              </div>
            </GlassCard>

            <div className="space-y-2">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
                >
                  <div>
                    <div className="font-semibold text-zinc-100">{p.name}</div>
                    <div className="text-xs text-zinc-400">
                      {p.word ? `ได้คำว่า "${p.word}"` : "ไม่ได้รับคำศัพท์"}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      p.role === "undercover"
                        ? "bg-rose-500/25 text-rose-200 border border-rose-500/30"
                        : p.role === "mr-white"
                        ? "bg-white/15 text-zinc-100 border border-white/25"
                        : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    }`}
                  >
                    {p.role === "undercover"
                      ? "Undercover"
                      : p.role === "mr-white"
                      ? "Mr. White"
                      : "Civilian"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <TactileButton
              variant="secondary"
              size="lg"
              onClick={() => setPhase("setup")}
            >
              ตั้งค่าใหม่
            </TactileButton>
            <TactileButton
              variant="emerald"
              size="lg"
              onClick={() => {
                if (activePair.id === "custom") {
                  setCustomCivilian("");
                  setCustomUndercover("");
                  setPhase("setup");
                } else {
                  startGame();
                }
              }}
            >
              <RotateCcw className="h-4 w-4" />
              <span>
                {activePair.id === "custom" ? "ใส่คู่คำใหม่" : "เล่นรอบใหม่"}
              </span>
            </TactileButton>
          </div>
        </div>
      )}

      {/* Mr. White last-chance guess */}
      <AnimatePresence>
        {phase === "discuss" && mrWhiteGuessPlayer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 p-4 sm:items-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-zinc-950 p-5 text-center shadow-2xl"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-zinc-100">
                <Ghost className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-zinc-50">
                  {mrWhiteGuessPlayer.name} คือ Mr. White!
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  มีโอกาสสุดท้าย — ทายคำของ Civilian ให้ถูกจะชนะทันที
                </p>
              </div>
              <input
                type="text"
                autoFocus
                value={mrWhiteGuessInput}
                onChange={(e) => setMrWhiteGuessInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitMrWhiteGuess()}
                placeholder="พิมพ์คำที่คิดว่าใช่..."
                className="h-12 w-full rounded-2xl border border-white/12 bg-white/5 px-4 text-center text-base text-zinc-50 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <TactileButton
                  variant="secondary"
                  size="md"
                  onClick={() => submitMrWhiteGuess(true)}
                >
                  ยอมแพ้
                </TactileButton>
                <TactileButton
                  variant="emerald"
                  size="md"
                  disabled={!mrWhiteGuessInput.trim()}
                  onClick={() => submitMrWhiteGuess()}
                >
                  ส่งคำตอบ
                </TactileButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
