import { cx } from "../lib/cx";

export interface SkeletonProps {
  shape?: "line" | "block" | "circle";
  /** What is behind it. Straight on the page, the usual grey can't be seen. */
  on?: "card" | "page";
}

/**
 * Fills the box it is put in, so the page sets its size to match the real
 * content. Mark the region around it with aria-busy.
 */
export function Skeleton({ shape = "line", on = "card" }: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={cx(
        "block size-full shimmer",
        on === "page" ? "bg-surface" : "bg-inset-strong",
        { line: "rounded-sm", block: "rounded-lg", circle: "rounded-round" }[
          shape
        ]
      )}
    />
  );
}
