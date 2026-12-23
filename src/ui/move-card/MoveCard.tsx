import Link from "next/link";
import type { GameOutcome, Side } from "@/core";
import type { Square } from "../board/position";
import { Icon } from "../icon/Icon";
import { PlayedAndBetter } from "../lib/PlayedAndBetter";
import { MiniBoard } from "../mini-board/MiniBoard";
import { ResultChip } from "../result-chip/ResultChip";

export interface MoveCardProps {
  /** The board before the move, seen from the player's side. */
  fen: string;
  side: Side;
  played: string;
  /** Marked on the board. Missing when none is known. */
  better?: { move: string; from: Square; to: Square };
  opponent: string;
  /** "Move 25, 19 Dec" */
  source: string;
  /** How the game ended. */
  result: GameOutcome;
  /** The game, open at this move. */
  href: string;
  onOpen?: () => void;
}

/** One move out of a list: which game, which move, and what was better. */
export function MoveCard({
  fen,
  side,
  played,
  better,
  opponent,
  source,
  result,
  href,
  onOpen,
}: MoveCardProps) {
  return (
    <Link
      href={href}
      onClick={onOpen}
      className="group relative flex h-full gap-16 rounded-2xl bg-surface p-16 text-primary shadow-elevation-1 focus-ring wash"
    >
      <div className="w-128 shrink-0">
        <MiniBoard fen={fen} orientation={side} lastMove={better} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-12">
        <div className="flex items-start gap-8">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="truncate type-title-m">
              <span className="sr-only">Against </span>
              {opponent}
            </p>
            <p className="type-caption text-secondary">{source}</p>
          </div>
          <ResultChip result={result} />
        </div>
        <div className="flex items-end justify-between gap-8">
          <PlayedAndBetter played={played} better={better?.move} />
          <span className="grid transition-transform motion-fast group-hover:translate-x-2">
            <Icon name="chevron-right" size={16} />
          </span>
        </div>
      </div>
    </Link>
  );
}
