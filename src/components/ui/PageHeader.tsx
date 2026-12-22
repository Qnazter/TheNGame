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
}

export function PageHeader({
  title,
  subtitle,
  badge,
  rightAction,
  backHref = "/",
}: PageHeaderProps) {
  return (
    <header className="mb-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href={backHref}
          aria-label="กลับหน้าหลัก"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-200 transition-transform active:scale-95 hover:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-semibold tracking-tight text-zinc-50">
              {title}
            </h1>
            {badge && (
              <span className="shrink-0 rounded-full border border-white/10 bg-white/8 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="truncate text-xs text-zinc-400">{subtitle}</p>
          )}
        </div>
      </div>
      {rightAction && <div className="shrink-0">{rightAction}</div>}
    </header>
  );
}
