import { cx } from "../lib/cx";

export interface SkeletonProps {
  shape?: "line" | "block" | "circle";
}

/**
 * Fills the box it is put in, so the page sets its size to match the real
 * content. Mark the region around it with aria-busy.
 */
export function Skeleton({ shape = "line" }: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={cx(
        "block size-full bg-inset-strong shimmer",
        { line: "rounded-sm", block: "rounded-lg", circle: "rounded-round" }[
          shape
        ]
      )}
    />
  );
}
