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
    "bg-rose-600 text-white hover:bg-rose-500 shadow-lg shadow-rose-950/50 border border-rose-500/40",
  emerald:
    "bg-emerald-500 text-zinc-950 font-semibold hover:bg-emerald-400 shadow-lg shadow-emerald-950/50 border border-emerald-400/50",
  secondary:
    "bg-white/8 text-zinc-100 hover:bg-white/12 border border-white/12",
  ghost:
    "bg-transparent text-zinc-300 hover:bg-white/8 border border-transparent",
  danger:
    "bg-rose-950/60 text-rose-200 hover:bg-rose-900/70 border border-rose-500/30",
};

const sizeClasses = {
  sm: "h-10 px-4 text-sm rounded-xl",
  md: "h-12 px-5 text-base rounded-2xl",
  lg: "h-14 px-6 text-base font-medium rounded-2xl",
  xl: "h-16 px-7 text-lg font-semibold rounded-3xl",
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
