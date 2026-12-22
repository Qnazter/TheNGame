"use client";

import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "emerald" | "secondary" | "ghost" | "danger";

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: Variant;
  size?: "sm" | "md" | "lg" | "xl";
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-white text-zinc-950 font-semibold hover:bg-zinc-200 border border-white/80",
  emerald:
    "bg-[#86EFAC] text-zinc-950 font-semibold hover:bg-emerald-300 border border-emerald-300/60",
  secondary:
    "bg-[#1A1D26] text-zinc-100 hover:bg-[#232734] border border-white/[0.08]",
  ghost:
    "bg-transparent text-zinc-300 hover:bg-white/8 border border-transparent",
  danger:
    "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30",
};

const sizeClasses = {
  sm: "h-10 px-4 text-sm rounded-full",
  md: "h-12 px-5 text-base rounded-full",
  lg: "h-14 px-6 text-base font-medium rounded-full",
  xl: "h-15 px-7 text-base font-semibold rounded-full",
};

export function TactileButton({
  children,
  variant = "secondary",
  size = "md",
  className,
  disabled,
  ...props
}: TactileButtonProps) {
  return (
    <button
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition-transform duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-40 cursor-pointer select-none",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
