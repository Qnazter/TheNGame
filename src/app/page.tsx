"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  EyeOff,
  Gamepad2,
  Grid3X3,
  Hash,
  MessageSquareQuote,
  Smartphone,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

type FilterMode = "all" | "Pass & Play" | "Room Sync";

const GAMES = [
  {
    id: "guess-the-word",
    href: "/guess-the-word",
    shortName: "HEADSUP",
    title: "อะไรอยู่บนหัวกุวะ",
    subtitle: "Guess the Word",
    description: "สุ่มคำ 1 คำต่อตา หันจอออกถามเพื่อน ใช่/ไม่ใช่",
    mode: "Pass & Play" as const,
    players: "2+ คน",
    icon: MessageSquareQuote,
    iconCircleClass: "bg-[#86EFAC]/15 text-[#86EFAC]",
    pillClass: "bg-[#86EFAC]/15 text-[#86EFAC]",
    strokeColor: "#86EFAC",
    sparkPath: "M2 18 C 12 16, 18 6, 28 11 C 38 16, 44 4, 58 6",
  },
  {
    id: "undercover",
    href: "/undercover",
    shortName: "SPY",
    title: "Undercover",
    subtitle: "สายลับ & Mr. White",
    description: "วนส่งเครื่องดูคำลับ จับเวลาโหวตและเฉลย",
    mode: "Pass & Play" as const,
    players: "3+ คน",
    icon: EyeOff,
    iconCircleClass: "bg-[#7DD3FC]/15 text-[#7DD3FC]",
    pillClass: "bg-[#7DD3FC]/15 text-[#7DD3FC]",
    strokeColor: "#7DD3FC",
    sparkPath: "M2 16 C 14 14, 22 18, 30 9 C 40 2, 48 12, 58 4",
  },
  {
    id: "medium",
    href: "/medium",
    shortName: "MIND",
    title: "Medium (ใจตรงกัน)",
    subtitle: "Mind Meld",
    description: "สุ่ม 2 คำพร้อมกัน พูดคำเชื่อมโยงให้ตรงกันใน 3 รอบ",
    mode: "Pass & Play" as const,
    players: "เป็นคู่",
    icon: Zap,
    iconCircleClass: "bg-[#D8B4FE]/15 text-[#D8B4FE]",
    pillClass: "bg-[#D8B4FE]/15 text-[#D8B4FE]",
    strokeColor: "#D8B4FE",
    sparkPath: "M2 12 C 12 4, 22 18, 32 10 C 42 4, 50 15, 58 8",
  },
  {
    id: "number-room",
    href: "/number-room",
    shortName: "ROOM",
    title: "ลำดับวัดใจ",
    subtitle: "Unique Number Room",
    description: "เข้าจากมือถือตัวเอง สุ่มเลข 1–100 ไม่ซ้ำกันทั้งห้อง",
    mode: "Room Sync" as const,
    players: "1–100 คน",
    icon: Hash,
    iconCircleClass: "bg-rose-400/15 text-rose-300",
    pillClass: "bg-rose-400/15 text-rose-300",
    strokeColor: "#FDA4AF",
    sparkPath: "M2 6 C 14 14, 24 8, 34 15 C 44 18, 50 6, 58 5",
  },
  {
    id: "tile-reveal",
    href: "/tile-reveal",
    shortName: "TILES",
    title: "เปิดแผ่นป้ายทายภาพ",
    subtitle: "Tile Reveal",
    description: "อัปโหลดรูปแล้วเปิดแผ่นป้ายทีละช่อง ทายให้ถูกก่อนเปิดหมด",
    mode: "Pass & Play" as const,
    players: "2+ คน",
    icon: Grid3X3,
    iconCircleClass: "bg-amber-300/15 text-amber-300",
    pillClass: "bg-amber-300/15 text-amber-300",
    strokeColor: "#FCD34D",
    sparkPath: "M2 14 C 12 6, 22 14, 32 7 C 42 15, 50 5, 58 10",
  },
];

const FILTERS: { value: FilterMode; label: string }[] = [
  { value: "all", label: "ทั้งหมด" },
  { value: "Pass & Play", label: "เครื่องเดียว" },
  { value: "Room Sync", label: "เล่นหลายคน" },
];

export default function HomePage() {
  const [filter, setFilter] = useState<FilterMode>("all");

  const featuredGames = GAMES.slice(0, 2);
  const filteredGames =
    filter === "all" ? GAMES : GAMES.filter((g) => g.mode === filter);

  return (
    <main className="flex flex-1 flex-col gap-6 py-1">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#161820] text-[#D8B4FE]">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-zinc-100">
            The N Game
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161820] px-3 py-1.5 text-[11px] font-medium text-zinc-300">
          <Sparkles className="h-3.5 w-3.5 text-[#D8B4FE]" />
          <span>Christmas Edition</span>
        </div>
      </div>

      {/* Hero Summary (Clearvest-style centered metric hero) */}
      <section className="space-y-2.5 py-2 text-center">
        <p className="text-xs font-medium text-zinc-400">Party Game Hub</p>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-50">
          ใครชนะได้ล้านนึง
        </h1>
        <div className="flex justify-center pt-0.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#86EFAC]/15 px-3.5 py-1 text-xs font-medium text-[#86EFAC]">
            <span>✦ GLHF</span>
          </span>
        </div>
      </section>

      {/* Featured 2-Column Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">เกมยอดฮิต</h2>
          <span className="rounded-full bg-[#161820] px-3 py-1 text-[11px] font-medium text-zinc-400">
            เล่นเลย
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {featuredGames.map((game) => {
            const Icon = game.icon;
            return (
              <Link
                key={game.id}
                href={game.href}
                className="flex flex-col justify-between gap-4 rounded-[24px] border border-white/[0.08] bg-[#12141A] p-4 transition-transform duration-150 active:scale-[0.97] hover:border-white/20"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${game.iconCircleClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="truncate text-xs font-semibold tracking-wider text-zinc-300">
                    {game.shortName}
                  </span>
                </div>

                <div>
                  <div className="text-base font-bold leading-snug text-zinc-50">
                    {game.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    {game.subtitle}
                  </div>
                </div>

                <div className="flex items-end justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${game.pillClass}`}
                  >
                    {game.players}
                  </span>
                  <svg
                    width="54"
                    height="20"
                    viewBox="0 0 60 22"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d={game.sparkPath}
                      stroke={game.strokeColor}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Pill Filter Tabs */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {FILTERS.map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${active
                    ? "bg-[#7DD3FC] text-zinc-950"
                    : "bg-[#161820] text-zinc-400 hover:text-zinc-200"
                  }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Clean Stacked List */}
        <div className="space-y-2.5">
          {filteredGames.map((game) => {
            const Icon = game.icon;
            const ModeIcon =
              game.mode === "Room Sync" ? Users : Smartphone;
            return (
              <Link
                key={game.id}
                href={game.href}
                className="flex items-center justify-between gap-3 rounded-[22px] border border-white/[0.08] bg-[#12141A] px-4 py-3.5 transition-transform duration-150 active:scale-[0.98] hover:border-white/20"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${game.iconCircleClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-zinc-50">
                      {game.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-400">
                      {game.description}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${game.pillClass}`}
                  >
                    <ModeIcon className="h-3 w-3" />
                    {game.players}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-zinc-500" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="pt-1 text-center text-[11px] text-zinc-600">
        ล้านกีบจร้าาาา กุตั๋วอิปึก อิอิ
      </footer>
    </main>
  );
}
