"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
}

export function GlassCard({ children, className }: GlassCardProps) {
  return (
    <div
      className={cn(
        "rounded-[24px] border border-white/[0.08] bg-[#12141A] p-5",
        className
      )}
    >
      {children}
    </div>
  );
}
