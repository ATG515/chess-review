import { useState } from "react";
import { cx } from "../lib/cx";
import { MiniBoard } from "../mini-board/MiniBoard";
import type { InsightExample } from "./InsightCard";

type Shown = Pick<InsightExample, "fen" | "side" | "better" | "href">;

/** The next board fades in on top of the last one, so nothing blinks. */
export function InsightBoard({ fen, side, better, href }: Shown) {
  // The last one, if any, then the current one.
  const [boards, setBoards] = useState<Shown[]>([{ fen, side, better, href }]);
  const current = boards[boards.length - 1];
  if (current.href !== href) {
    setBoards([current, { fen, side, better, href }]);
  }
  return (
    <div className="relative">
      {/* In one list, so the last board stays as it is instead of being drawn again. */}
      {boards.map((board) => (
        <div
          key={board.href}
          className={cx(
            "transition-opacity motion-panel starting:opacity-0",
            board === current ? "relative" : "absolute inset-0"
          )}
        >
          <MiniBoard
            fen={board.fen}
            orientation={board.side}
            lastMove={board.better}
          />
        </div>
      ))}
    </div>
  );
}
