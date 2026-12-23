import type { CSSProperties, ReactNode } from "react";
import { cx } from "../cx";

/** Its place among the things that arrive together, from 0. */
export const inOrder = (order: number) =>
  ({ "--order": order }) as CSSProperties;

/** One box of text that slides up from behind its own lower edge. */
export function Sweep({
  order = 0,
  className,
  children,
}: {
  order?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx("sweep", className)} style={inOrder(order)}>
      <span>{children}</span>
    </span>
  );
}
