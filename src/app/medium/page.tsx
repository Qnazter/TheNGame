"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { TactileButton } from "@/components/ui/TactileButton";
import { loadMediumWords, loadSavedFriends } from "@/lib/storage";
import { fireFestiveConfetti } from "@/lib/confetti";

interface Team {
  id: string;
  name: string;
  score: number;
  matches: number;
}

const ROUND_POINTS = [
  { round: 1, label: "รอบ 1", points: 3 },
  { round: 2, label: "รอบ 2", points: 2 },
  { round: 3, label: "รอบ 3", points: 1 },
];

function pickTwoWords(words: string[]): [string, string] {
  if (words.length < 2) return ["คริสต์มาส", "ของขวัญ"];
  const i = Math.floor(Math.random() * words.length);
  let j = Math.floor(Math.random() * words.length);
  while (j === i) {
    j = Math.floor(Math.random() * words.length);
  }
  return [words[i], words[j]];
}

export default function MediumPage() {
  const [words] = useState<string[]>(() => loadMediumWords());
  const [savedFriends] = useState<string[]>(() => loadSavedFriends());
  const [teams, setTeams] = useState<Team[]>([
    { id: "team-1", name: "คู่ที่ 1", score: 0, matches: 0 },
    { id: "team-2", name: "คู่ที่ 2", score: 0, matches: 0 },
  ]);
  const [activeTeamId, setActiveTeamId] = useState("team-1");
  const [teamInput, setTeamInput] = useState("");

  const [pair, setPair] = useState<[string, string]>(() => [
    words[0] ?? "คริสต์มาส",
    words[1] ?? "ของขวัญ",
  ]);
  const [cardKey, setCardKey] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setPair(pickTwoWords(words));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [words]);

  const activeTeam = teams.find((t) => t.id === activeTeamId) ?? teams[0];

  const drawNewWords = () => {
    setPair(pickTwoWords(words));
    setCardKey((k) => k + 1);
    setLastFeedback(null);
  };

  const appendFriendToTeamInput = (friendName: string) => {
    setTeamInput((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return friendName;
      if (trimmed.includes(friendName)) return prev;
      return `${trimmed} - ${friendName}`;
    });
  };

  const addTeam = () => {
    const trimmed = teamInput.trim();
    if (!trimmed) return;
    const newTeam: Team = {
      id: `team-${Date.now()}`,
      name: trimmed,
      score: 0,
      matches: 0,
    };
    setTeams((prev) => [...prev, newTeam]);
    setActiveTeamId(newTeam.id);
    setTeamInput("");
  };

  const removeTeam = (id: string) => {
    if (teams.length <= 1) return;
    const filtered = teams.filter((t) => t.id !== id);
    setTeams(filtered);
    if (activeTeamId === id) {
      setActiveTeamId(filtered[0].id);
    }
  };

  const recordMatch = (round: number, points: number) => {
    if (!activeTeam) return;
    setTeams((prev) =>
      prev.map((t) =>
        t.id === activeTeam.id
          ? { ...t, score: t.score + points, matches: t.matches + 1 }
          : t
      )
    );
    fireFestiveConfetti();
    setLastFeedback(`${activeTeam.name} ใจตรงกันในรอบที่ ${round}! (+${points} คะแนน)`);
    window.setTimeout(() => {
      setPair(pickTwoWords(words));
      setCardKey((k) => k + 1);
    }, 550);
  };

  const resetScores = () => {
    setTeams((prev) => prev.map((t) => ({ ...t, score: 0, matches: 0 })));
    setLastFeedback(null);
  };

  return (
    <main className="flex flex-1 flex-col gap-5">
      <PageHeader
        title="Medium (ใจตรงกัน)"
        subtitle="Pass & Play · ทายคำเชื่อมโยงเป็นคู่"
      />

      {/* Team Selector + Add */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <Users className="h-3.5 w-3.5" />
            <span>เลือกคู่ที่กำลังเล่น</span>
          </span>
          <button
            onClick={resetScores}
            className="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>รีเซ็ตคะแนน</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {teams.map((team) => {
            const isActive = team.id === activeTeam?.id;
            return (
              <div
                key={team.id}
                className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-sm transition-all ${
                  isActive
                    ? "border-rose-500/60 bg-rose-600/20 text-zinc-50 font-semibold"
                    : "border-white/10 bg-white/[0.04] text-zinc-300"
                }`}
              >
                <button
                  onClick={() => setActiveTeamId(team.id)}
                  className="cursor-pointer"
                >
                  {team.name}{" "}
                  <span className="ml-1 font-mono text-xs text-emerald-300">
                    ({team.score})
                  </span>
                </button>
                {teams.length > 1 && (
                  <button
                    onClick={() => removeTeam(team.id)}
                    className="text-zinc-500 hover:text-rose-300 cursor-pointer"
                    aria-label={`ลบ ${team.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={teamInput}
            onChange={(e) => setTeamInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTeam()}
            placeholder="เพิ่มชื่อคู่/ทีม เช่น บีม - มิ้นท์..."
            className="h-10 flex-1 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/50 focus:outline-none"
          />
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={addTeam}
            className="h-10 px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>เพิ่มคู่</span>
          </TactileButton>
        </div>

        {savedFriends.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-500">จับคู่จากเพื่อน:</span>
            {savedFriends.map((friend) => (
              <button
                key={friend}
                type="button"
                onClick={() => appendFriendToTeamInput(friend)}
                className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300 active:scale-95 cursor-pointer"
              >
                + {friend}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Dual Word Cards */}
      <AnimatePresence mode="wait">
        <motion.div
          key={cardKey}
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.97 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 gap-3"
        >
          <GlassCard className="relative flex min-h-[120px] flex-col items-center justify-center border-rose-500/25 bg-gradient-to-br from-rose-600/15 to-white/[0.03] text-center">
            <span className="mb-1 text-[11px] font-medium uppercase tracking-widest text-rose-300/80">
              คำที่ 1
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
              {pair[0]}
            </h2>
          </GlassCard>

          <div className="flex items-center justify-center -my-1.5 z-10">
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-zinc-900 text-emerald-400 shadow">
              <Zap className="h-4 w-4" />
            </div>
          </div>

          <GlassCard className="relative flex min-h-[120px] flex-col items-center justify-center border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 to-white/[0.03] text-center">
            <span className="mb-1 text-[11px] font-medium uppercase tracking-widest text-emerald-300/80">
              คำที่ 2
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
              {pair[1]}
            </h2>
          </GlassCard>
        </motion.div>
      </AnimatePresence>

      {lastFeedback && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2.5 text-xs font-medium text-emerald-200"
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{lastFeedback}</span>
        </motion.div>
      )}

      {/* Action Buttons */}
      <div className="space-y-2.5">
        <p className="text-center text-xs text-zinc-400">
          บันทึกผลให้ <span className="font-semibold text-zinc-200">{activeTeam?.name}</span> เมื่อพูดคำเชื่อมโยงตรงกัน
        </p>
        <div className="grid grid-cols-3 gap-2.5">
          {ROUND_POINTS.map((item) => (
            <TactileButton
              key={item.round}
              variant="emerald"
              size="lg"
              onClick={() => recordMatch(item.round, item.points)}
              className="h-16 flex-col gap-0.5 px-2"
            >
              <span className="flex items-center gap-1 text-sm font-bold">
                <Check className="h-4 w-4 stroke-[2.5]" />
                {item.label}
              </span>
              <span className="font-mono text-[11px] opacity-80">
                +{item.points} คะแนน
              </span>
            </TactileButton>
          ))}
        </div>

        <TactileButton
          variant="secondary"
          size="lg"
          onClick={drawNewWords}
          className="w-full"
        >
          <RefreshCw className="h-4 w-4" />
          <span>ไม่ตรง / สุ่มคำคู่ใหม่</span>
        </TactileButton>
      </div>

      {/* Scoreboard */}
      <GlassCard className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          <Trophy className="h-3.5 w-3.5 text-amber-400" />
          <span>ตารางคะแนนรวม</span>
        </div>
        <div className="space-y-1.5">
          {[...teams]
            .sort((a, b) => b.score - a.score)
            .map((t, i) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs text-zinc-500">
                    #{i + 1}
                  </span>
                  <span className="font-medium text-zinc-100">{t.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-500">
                    ตรง {t.matches} ครั้ง
                  </span>
                  <span className="font-mono font-bold text-emerald-300">
                    {t.score}
                  </span>
                </div>
              </div>
            ))}
        </div>
      </GlassCard>
    </main>
  );
}
