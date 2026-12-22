"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  EyeOff,
  Hash,
  MessageSquareQuote,
  Smartphone,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

const games = [
  {
    id: "guess-the-word",
    href: "/guess-the-word",
    number: "01",
    title: "อะไรอยู่บนหัวกุวะ",
    subtitle: "Guess the Word",
    description: "สุ่มคำ 1 คำต่อตา หันจอออกถามเพื่อน ใช่/ไม่ใช่ พร้อมตั้งเวลา",
    mode: "Pass & Play",
    modeIcon: Smartphone,
    icon: MessageSquareQuote,
    accentClass: "from-rose-600/20 to-rose-950/10 border-rose-500/20",
    iconBgClass: "bg-rose-600/20 text-rose-400 border-rose-500/30",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/25",
  },
  {
    id: "undercover",
    href: "/undercover",
    number: "02",
    title: "Undercover",
    subtitle: "จับผิดสายลับ & Mr. White",
    description: "วนส่งเครื่องดูคำลับ ซ่อนคำมิดชิด จับเวลาโหวตและเฉลย",
    mode: "Pass & Play",
    modeIcon: Smartphone,
    icon: EyeOff,
    accentClass: "from-emerald-500/20 to-emerald-950/10 border-emerald-500/20",
    iconBgClass: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  },
  {
    id: "medium",
    href: "/medium",
    number: "03",
    title: "Medium (ใจตรงกัน)",
    subtitle: "Mind Meld",
    description: "สุ่ม 2 คำพร้อมกัน พูดคำเชื่อมโยงให้ตรงกันใน 3 รอบ",
    mode: "Pass & Play",
    modeIcon: Smartphone,
    icon: Zap,
    accentClass: "from-white/10 to-white/[0.02] border-white/12",
    iconBgClass: "bg-white/10 text-zinc-100 border-white/20",
    badgeClass: "bg-white/10 text-zinc-300 border-white/15",
  },
  {
    id: "number-room",
    href: "/number-room",
    number: "04",
    title: "ลำดับวัดใจ",
    subtitle: "Unique Number Room",
    description: "เข้าจากมือถือตัวเอง สุ่มเลข 1–100 ไม่ซ้ำกันทั้งห้อง",
    mode: "Room Sync",
    modeIcon: Users,
    icon: Hash,
    accentClass: "from-emerald-500/25 via-rose-600/10 to-transparent border-emerald-500/30",
    iconBgClass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  },
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col justify-between gap-6 py-2">
      <div>
        {/* Festive Minimal Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-6 space-y-3"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Christmas Dinner Edition</span>
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-50">
              The N Game
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              ใครชนะได้ล้านนึง
            </p>
          </div>
        </motion.div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 gap-3.5">
          {games.map((game, index) => {
            const Icon = game.icon;
            const ModeIcon = game.modeIcon;
            return (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.05 * (index + 1) }}
              >
                <Link
                  href={game.href}
                  className={`group relative block overflow-hidden rounded-3xl border bg-gradient-to-br p-5 backdrop-blur-md transition-all duration-150 active:scale-[0.98] hover:border-white/25 ${game.accentClass}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${game.iconBgClass}`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-medium text-zinc-500">
                            {game.number}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${game.badgeClass}`}
                          >
                            <ModeIcon className="h-3 w-3" />
                            {game.mode}
                          </span>
                        </div>
                        <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-50">
                          {game.title}
                        </h2>
                        <p className="text-xs font-medium text-zinc-400">
                          {game.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition-colors group-hover:bg-white/15 group-hover:text-zinc-100">
                      <ArrowUpRight className="h-4 w-4" />
                    </div>
                  </div>

                  <p className="mt-3.5 text-sm leading-relaxed text-zinc-300/90">
                    {game.description}
                  </p>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Subtle Footer */}
      <footer className="pt-2 text-center text-xs text-zinc-500">
        ล้านกีบจร้าาาา กุตั๋วอิปึก อิอิ
      </footer>
    </main>
  );
}
