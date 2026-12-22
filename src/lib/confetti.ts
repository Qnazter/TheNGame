import confetti from "canvas-confetti";

export function fireFestiveConfetti() {
  if (typeof window === "undefined") return;
  confetti({
    particleCount: 65,
    spread: 70,
    origin: { y: 0.65 },
    colors: ["#E11D48", "#10B981", "#F59E0B", "#FAFAFA"],
    disableForReducedMotion: true,
  });
}
