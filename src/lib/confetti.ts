import confetti from "canvas-confetti";

export function fireFestiveConfetti() {
  if (typeof window === "undefined") return;
  confetti({
    particleCount: 45,
    spread: 65,
    origin: { y: 0.65 },
    colors: ["#E11D48", "#10B981", "#F59E0B", "#FAFAFA"],
    disableForReducedMotion: true,
  });
}
