"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: string;
  rightAction?: ReactNode;
  backHref?: string;
  onBack?: () => void;
}

export function PageHeader({
  title,
  subtitle,
  badge,
  rightAction,
  backHref = "/",
  onBack,
}: PageHeaderProps) {
  return (
    <header className="mb-5 grid grid-cols-[auto_1fr_auto] items-center gap-3">
      <Link
        href={backHref}
        onClick={onBack}
        aria-label="กลับหน้าหลัก"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#161820] text-zinc-200 transition-transform active:scale-95 hover:bg-white/10"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>
      <div className="min-w-0 text-center">
        <div className="flex items-center justify-center gap-2">
          <h1 className="truncate text-base font-semibold tracking-tight text-zinc-50">
            {title}
          </h1>
          {badge && (
            <span className="shrink-0 rounded-full border border-purple-300/30 bg-purple-300/15 px-2 py-0.5 text-[10px] font-semibold text-purple-200">
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="truncate text-[11px] text-zinc-400">{subtitle}</p>
        )}
      </div>
      <div className="flex min-w-10 justify-end">{rightAction}</div>
    </header>
  );
}
