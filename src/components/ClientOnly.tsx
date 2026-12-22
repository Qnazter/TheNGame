"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const noopSubscribe = () => () => {};

/**
 * Returns false during SSR and the hydration pass, true afterwards.
 * Lets pages read localStorage in useState initializers without
 * causing hydration mismatches.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

export function ClientOnly({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      fallback ?? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
          กำลังโหลด...
        </div>
      )
    );
  }
  return <>{children}</>;
}
