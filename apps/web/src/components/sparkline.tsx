import { cn } from "@/lib/utils";

/** A month of daily closes as a small line. Neutral on purpose: the number beside it carries the color. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) {
    return null;
  }
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((value, index) => `${((index / (values.length - 1)) * 100).toFixed(1)},${(22 - ((value - low) / span) * 20).toFixed(1)}`).join(" ");

  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" className={cn("h-6 w-16 text-muted-foreground", className)}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
