import { cx } from "./cx";

/** How one game went. "none" is an empty ring. */
export type Mark = "win" | "draw" | "loss" | "none";

const FILL: Record<Mark, string> = {
  win: "fill-result-win",
  draw: "fill-result-draw",
  loss: "fill-result-loss",
  none: "fill-none stroke-current text-on-ink-muted",
};

export interface ResultMarkProps {
  mark: Mark;
  /** Tailwind size classes from the design values. */
  size: string;
  /** The same size in pixels, which keeps the ring's line even. */
  pixels: number;
}

/** A round mark. Decorative: the words beside it say what it means. */
export function ResultMark({ mark, size, pixels }: ResultMarkProps) {
  const isRing = mark === "none";
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${pixels} ${pixels}`}
      className={cx("shrink-0", size, FILL[mark])}
    >
      <circle
        cx={pixels / 2}
        cy={pixels / 2}
        r={isRing ? pixels / 2 - 0.75 : pixels / 2}
        strokeWidth={isRing ? 1.5 : 0}
      />
    </svg>
  );
}
