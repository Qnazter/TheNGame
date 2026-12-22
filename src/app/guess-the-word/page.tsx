"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Clock,
  Edit3,
  Eye,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { TactileButton } from "@/components/ui/TactileButton";
import { type GuessWordCategory } from "@/data/words";
import {
  loadGuessCategories,
  resetGuessCategories,
  saveGuessCategories,
} from "@/lib/storage";
import { fireFestiveConfetti } from "@/lib/confetti";

type Phase = "setup" | "ready" | "playing" | "result";

const TIMER_PRESETS = [
  { label: "1 นาที", seconds: 60 },
  { label: "2 นาที", seconds: 120 },
  { label: "3 นาที", seconds: 180 },
  { label: "ไม่จับเวลา", seconds: 0 },
];

export default function GuessTheWordPage() {
  const [categories, setCategories] = useState<GuessWordCategory[]>(() =>
    loadGuessCategories()
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    () => loadGuessCategories()[0]?.id ?? ""
  );

  // 0 means unlimited / no countdown
  const [durationSeconds, setDurationSeconds] = useState<number>(120);
  const [customMinutes, setCustomMinutes] = useState<string>("2");
  const [customSeconds, setCustomSeconds] = useState<string>("0");

  const [phase, setPhase] = useState<Phase>("setup");
  const [currentWord, setCurrentWord] = useState<string>("");
  const [timeLeft, setTimeLeft] = useState<number>(120);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerPaused, setTimerPaused] = useState<boolean>(false);
  const [turnOutcome, setTurnOutcome] = useState<"won" | "lost">("won");

  // Word Editor modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [newWordInput, setNewWordInput] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");

  const activeCategory = useMemo(
    () =>
      categories.find((c) => c.id === selectedCategoryId) ?? categories[0],
    [categories, selectedCategoryId]
  );

  // Countdown / Elapsed timer during active turn
  useEffect(() => {
    if (phase !== "playing" || timerPaused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      if (durationSeconds > 0) {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(id);
            setTurnOutcome("lost");
            setPhase("result");
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timerPaused, durationSeconds]);

  const selectPreset = (sec: number) => {
    setDurationSeconds(sec);
    setCustomMinutes(String(Math.floor(sec / 60)));
    setCustomSeconds(String(sec % 60));
  };

  const applyCustomTimer = (minStr: string, secStr: string) => {
    setCustomMinutes(minStr);
    setCustomSeconds(secStr);
    const mins = Math.max(0, parseInt(minStr || "0", 10) || 0);
    const secs = Math.max(0, Math.min(59, parseInt(secStr || "0", 10) || 0));
    setDurationSeconds(mins * 60 + secs);
  };

  const pickRandomWord = (exclude?: string): string => {
    const pool = activeCategory?.words ?? [];
    if (pool.length === 0) return "";
    if (pool.length === 1) return pool[0];
    let picked = pool[Math.floor(Math.random() * pool.length)];
    if (exclude && picked === exclude) {
      picked = pool[(pool.indexOf(picked) + 1) % pool.length];
    }
    return picked;
  };

  const prepareTurn = () => {
    if (!activeCategory || activeCategory.words.length === 0) return;
    setCurrentWord(pickRandomWord(currentWord));
    setTimeLeft(durationSeconds);
    setElapsedSeconds(0);
    setTimerPaused(false);
    setPhase("ready");
  };

  const revealAndStartTurn = () => {
    setTimeLeft(durationSeconds);
    setElapsedSeconds(0);
    setTimerPaused(false);
    setPhase("playing");
  };

  const rerollWord = () => {
    setCurrentWord((prev) => pickRandomWord(prev));
  };

  const finishTurn = (outcome: "won" | "lost") => {
    setTurnOutcome(outcome);
    setPhase("result");
    if (outcome === "won") {
      fireFestiveConfetti();
    }
  };

  const handleAddWord = () => {
    const trimmed = newWordInput.trim();
    if (!trimmed || !activeCategory) return;
    if (activeCategory.words.includes(trimmed)) {
      setNewWordInput("");
      return;
    }
    const updated = categories.map((cat) =>
      cat.id === activeCategory.id
        ? { ...cat, words: [trimmed, ...cat.words] }
        : cat
    );
    setCategories(updated);
    saveGuessCategories(updated);
    setNewWordInput("");
  };

  const handleDeleteWord = (wordToDelete: string) => {
    if (!activeCategory) return;
    const updated = categories.map((cat) =>
      cat.id === activeCategory.id
        ? { ...cat, words: cat.words.filter((w) => w !== wordToDelete) }
        : cat
    );
    setCategories(updated);
    saveGuessCategories(updated);
  };

  const handleCreateCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    const newCat: GuessWordCategory = {
      id: `custom-${Date.now()}`,
      name,
      description: "หมวดคำศัพท์ที่สร้างเอง",
      words: [],
    };
    const updated = [...categories, newCat];
    setCategories(updated);
    saveGuessCategories(updated);
    setSelectedCategoryId(newCat.id);
    setNewCategoryName("");
  };

  const handleResetWords = () => {
    const defaults = resetGuessCategories();
    setCategories(defaults);
    setSelectedCategoryId(defaults[0].id);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const progressPct =
    durationSeconds > 0 ? Math.max(0, (timeLeft / durationSeconds) * 100) : 100;

  return (
    <main className="flex flex-1 flex-col">
      <PageHeader
        title="อะไรอยู่บนหัวกุวะ"
        subtitle="ตาละ 1 คำ · ถาม ใช่ / ไม่ใช่"
        rightAction={
          phase === "setup" ? (
            <button
              onClick={() => setIsEditorOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-zinc-200 transition-transform active:scale-95 hover:bg-white/10 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>แก้คำศัพท์</span>
            </button>
          ) : phase === "playing" ? (
            <button
              onClick={rerollWord}
              className="flex h-10 items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-zinc-300 transition-transform active:scale-95 hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>เปลี่ยนคำ</span>
            </button>
          ) : null
        }
      />

      {phase === "setup" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Category Selection */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  เลือกหมวดคำศัพท์
                </label>
                <span className="text-xs text-zinc-500">
                  {activeCategory?.words.length ?? 0} คำ
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {categories.map((cat) => {
                  const isSelected = cat.id === activeCategory?.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.98] cursor-pointer ${
                        isSelected
                          ? "border-rose-500/60 bg-rose-600/15 shadow-lg shadow-rose-950/20"
                          : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07]"
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-zinc-50">
                          {cat.name}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-400">
                          {cat.description}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 font-mono text-xs ${
                          isSelected
                            ? "bg-rose-500/25 text-rose-200"
                            : "bg-white/8 text-zinc-400"
                        }`}
                      >
                        {cat.words.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Custom Timer Selection */}
            <GlassCard className="space-y-3.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Clock className="h-3.5 w-3.5" />
                  <span>ตั้งเวลาต่อตา</span>
                </label>
                <span className="font-mono text-xs text-emerald-300">
                  {durationSeconds > 0 ? formatTime(durationSeconds) : "ไม่จำกัด"}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {TIMER_PRESETS.map((opt) => {
                  const isSelected = durationSeconds === opt.seconds;
                  return (
                    <button
                      key={opt.seconds}
                      onClick={() => selectPreset(opt.seconds)}
                      className={`h-10 rounded-xl border text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                        isSelected
                          ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                          : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Manual Minutes / Seconds Input */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-zinc-400 shrink-0">
                  ระบุเอง:
                </span>
                <div className="flex flex-1 items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={customMinutes}
                    onChange={(e) =>
                      applyCustomTimer(e.target.value, customSeconds)
                    }
                    className="h-10 w-full rounded-xl border border-white/12 bg-white/5 px-3 text-center font-mono text-sm text-zinc-50 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <span className="text-xs text-zinc-400">นาที</span>
                </div>
                <div className="flex flex-1 items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={customSeconds}
                    onChange={(e) =>
                      applyCustomTimer(customMinutes, e.target.value)
                    }
                    className="h-10 w-full rounded-xl border border-white/12 bg-white/5 px-3 text-center font-mono text-sm text-zinc-50 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <span className="text-xs text-zinc-400">วินาที</span>
                </div>
              </div>
            </GlassCard>
          </div>

          <TactileButton
            variant="primary"
            size="xl"
            onClick={prepareTurn}
            disabled={!activeCategory || activeCategory.words.length === 0}
            className="w-full"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>เริ่มเล่น (สุ่ม 1 คำ)</span>
          </TactileButton>
        </div>
      )}

      {phase === "ready" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="flex flex-1 items-center justify-center">
            <GlassCard className="flex min-h-[280px] w-full flex-col items-center justify-center gap-4 border-rose-500/25 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
                <Eye className="h-8 w-8" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold text-zinc-50">
                  หันหน้าจอออกหาเพื่อน!
                </h2>
                <p className="max-w-xs text-sm leading-relaxed text-zinc-400">
                  คนทายห้ามแอบดูนะ — ให้เพื่อนเป็นคนกดปุ่มด้านล่างเพื่อเปิดคำบนหัวและเริ่มจับเวลา
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs text-zinc-300">
                {durationSeconds > 0
                  ? `เวลาตานี้ ${formatTime(durationSeconds)}`
                  : "โหมดไม่จับเวลา"}
              </span>
            </GlassCard>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <TactileButton
              variant="secondary"
              size="xl"
              onClick={() => setPhase("setup")}
              className="col-span-1"
            >
              ตั้งค่า
            </TactileButton>
            <TactileButton
              variant="emerald"
              size="xl"
              onClick={revealAndStartTurn}
              className="col-span-2"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>เปิดคำ & เริ่มเวลา</span>
            </TactileButton>
          </div>
        </div>
      )}

      {phase === "playing" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          {/* Timer Strip */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setTimerPaused((p) => !p)}
                className="flex h-9 items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-zinc-200 active:scale-95 cursor-pointer"
              >
                {timerPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-emerald-400" />
                    <span>เดินเวลาต่อ</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 text-zinc-400" />
                    <span>หยุดเวลาชั่วคราว</span>
                  </>
                )}
              </button>
              <div
                className={`font-mono text-3xl font-bold tracking-tight ${
                  durationSeconds > 0 && timeLeft <= 10
                    ? "animate-pulse text-rose-400"
                    : "text-zinc-50"
                }`}
              >
                {durationSeconds > 0
                  ? formatTime(timeLeft)
                  : formatTime(elapsedSeconds)}
              </div>
            </div>
            {durationSeconds > 0 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-1000 ease-linear ${
                    timeLeft <= 10 ? "bg-rose-500" : "bg-emerald-500"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Giant Single Word Card */}
          <div className="flex flex-1 items-center justify-center py-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentWord}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.2 }}
                className="w-full"
              >
                <GlassCard className="flex min-h-[260px] flex-col items-center justify-center gap-4 border-white/15 bg-gradient-to-b from-white/[0.08] to-white/[0.03] px-6 py-10 text-center">
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-400">
                    {activeCategory?.name}
                  </span>
                  <h2 className="break-words text-4xl font-bold leading-snug tracking-tight text-zinc-50 sm:text-5xl">
                    {currentWord}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    คนทายถามคำถาม · เพื่อนตอบแค่ &ldquo;ใช่&rdquo; หรือ &ldquo;ไม่ใช่&rdquo;
                  </p>
                </GlassCard>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Turn Outcome Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <TactileButton
              variant="danger"
              size="xl"
              onClick={() => finishTurn("lost")}
              className="h-20 flex-col gap-1"
            >
              <X className="h-6 w-6" />
              <span className="text-sm font-medium">ยอมแพ้ / ไม่ถูก</span>
            </TactileButton>
            <TactileButton
              variant="emerald"
              size="xl"
              onClick={() => finishTurn("won")}
              className="h-20 flex-col gap-1"
            >
              <Check className="h-7 w-7 stroke-[2.5]" />
              <span className="text-base font-bold">ทายถูกแล้ว!</span>
            </TactileButton>
          </div>
        </div>
      )}

      {phase === "result" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="flex flex-1 items-center justify-center">
            <GlassCard className="w-full space-y-4 py-8 text-center">
              <div
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
                  turnOutcome === "won"
                    ? "border-emerald-500/30 bg-emerald-500/20 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/20 text-rose-300"
                }`}
              >
                {turnOutcome === "won" ? (
                  <Sparkles className="h-7 w-7" />
                ) : (
                  <X className="h-7 w-7" />
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {turnOutcome === "won"
                    ? "สุดยอด! ทายถูกในตานี้"
                    : durationSeconds > 0 && timeLeft === 0
                    ? "หมดเวลา!"
                    : "ยอมแพ้ในตานี้"}
                </p>
                <h2 className="mt-2 text-4xl font-bold text-zinc-50">
                  {currentWord}
                </h2>
                <p className="mt-2 font-mono text-sm text-zinc-400">
                  ใช้เวลาไป {formatTime(elapsedSeconds)}
                </p>
              </div>
            </GlassCard>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <TactileButton
              variant="secondary"
              size="lg"
              onClick={() => setPhase("setup")}
            >
              ตั้งค่าใหม่
            </TactileButton>
            <TactileButton variant="primary" size="lg" onClick={prepareTurn}>
              <RotateCcw className="h-4 w-4" />
              <span>ตาถัดไป</span>
            </TactileButton>
          </div>
        </div>
      )}

      {/* Word Pack Editor Modal */}
      <AnimatePresence>
        {isEditorOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-3xl border border-white/15 bg-zinc-950 p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-50">
                    จัดการคำศัพท์
                  </h3>
                  <p className="text-xs text-zinc-400">
                    หมวด: {activeCategory?.name}
                  </p>
                </div>
                <button
                  onClick={() => setIsEditorOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Add new word */}
              <div className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={newWordInput}
                  onChange={(e) => setNewWordInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddWord()}
                  placeholder="พิมพ์คำศัพท์ใหม่..."
                  className="h-11 flex-1 rounded-2xl border border-white/12 bg-white/5 px-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
                />
                <TactileButton
                  variant="emerald"
                  size="sm"
                  onClick={handleAddWord}
                  className="h-11 px-4"
                >
                  <Plus className="h-4 w-4" />
                  <span>เพิ่ม</span>
                </TactileButton>
              </div>

              {/* Create custom category */}
              <div className="mb-4 flex gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateCategory()}
                  placeholder="หรือสร้างหมวดใหม่..."
                  className="h-10 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
                />
                <TactileButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCreateCategory}
                  className="h-10 text-xs"
                >
                  สร้างหมวด
                </TactileButton>
              </div>

              {/* Word list */}
              <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                {activeCategory?.words.map((word) => (
                  <div
                    key={word}
                    className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2 text-sm text-zinc-200"
                  >
                    <span>{word}</span>
                    <button
                      onClick={() => handleDeleteWord(word)}
                      className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                      aria-label={`ลบคำว่า ${word}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {activeCategory?.words.length === 0 && (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    ยังไม่มีคำศัพท์ในหมวดนี้ เพิ่มคำใหม่ด้านบนได้เลย
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <button
                  onClick={handleResetWords}
                  className="text-xs text-zinc-400 underline-offset-4 hover:text-rose-300 hover:underline cursor-pointer"
                >
                  รีเซ็ตเป็นค่าเริ่มต้น
                </button>
                <TactileButton
                  variant="primary"
                  size="sm"
                  onClick={() => setIsEditorOpen(false)}
                >
                  เสร็จสิ้น
                </TactileButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
