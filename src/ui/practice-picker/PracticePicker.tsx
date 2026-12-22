import type { Side } from "@/core";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";
import { MiniBoard } from "../mini-board/MiniBoard";

export interface PracticePickerProps {
  moves: {
    id: string;
    fen: string;
    side: Side;
    opponent: string;
    /** The best move was found. */
    found?: boolean;
  }[];
  /** The id of the move on the board. */
  current: string;
  onPick: (id: string) => void;
}

/** The moves in a practice, as small boards. */
export function PracticePicker({
  moves,
  current,
  onPick,
}: PracticePickerProps) {
  return (
    <ul
      aria-label="Moves to practise"
      className="grid grid-cols-3 gap-8 desktop:gap-16"
    >
      {moves.map(({ id, fen, side, opponent, found }) => (
        <li key={id} className="min-w-0">
          <button
            type="button"
            aria-current={id === current ? "step" : undefined}
            aria-label={`Move against ${opponent}${found ? ", found" : ""}`}
            onClick={() => onPick(id)}
            className="relative flex w-full cursor-pointer flex-col gap-12 rounded-2xl bg-surface p-6 focus-ring wash desktop:rounded-lg desktop:bg-inset desktop:p-12"
          >
            {/* Fades in on top, so choosing a move doesn't shift anything. */}
            <span
              className={cx(
                "pointer-events-none absolute inset-0 rounded-2xl border-2 border-strong transition-opacity motion-fast desktop:rounded-lg",
                id === current ? "opacity-100" : "opacity-0"
              )}
            />
            <MiniBoard fen={fen} orientation={side} />
            <span className="hidden h-16 w-full items-center gap-8 desktop:flex">
              <span className="min-w-0 flex-1 truncate text-left type-label-s text-primary">
                {opponent}
              </span>
              {found && (
                <span className="appear">
                  <ClassificationBadge quality="best" />
                </span>
              )}
            </span>
            {found && (
              <span className="absolute top-4 right-4 appear desktop:hidden">
                <ClassificationBadge quality="best" />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
