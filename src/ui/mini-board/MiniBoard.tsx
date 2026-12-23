import { memo } from "react";
import type { Side } from "@/core";
import { parseFen, type Square, toXY } from "../board/position";
import { Piece } from "../piece/Piece";

export interface MiniBoardProps {
  fen: string;
  /** The side the player played. */
  orientation?: Side;
  /** Describe it when nothing beside it does: "Final position". */
  label?: string;
  lastMove?: { from: Square; to: Square };
  /** A piece that can be taken, marked in coral. */
  inDanger?: Square;
}

/** Fills the width it is given. For looking at only. */
export const MiniBoard = memo(function MiniBoard({
  fen,
  orientation = "white",
  label,
  lastMove,
  inDanger,
}: MiniBoardProps) {
  const at = (square: Square) => {
    const [x, y] = toXY(square, orientation);
    return { left: `${x * 12.5}%`, top: `${y * 12.5}%` };
  };
  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="board-squares relative aspect-square w-full overflow-hidden rounded-sm"
    >
      {lastMove &&
        [lastMove.from, lastMove.to].map((square) => (
          <span
            key={square}
            className="absolute size-1/8 bg-board-highlight-last-move"
            style={at(square)}
          />
        ))}
      {inDanger && (
        <span
          className="absolute size-1/8 bg-board-highlight-check"
          style={at(inDanger)}
        />
      )}
      {parseFen(fen).map(({ square, color, type }) => (
        <span key={square} className="absolute size-1/8" style={at(square)}>
          <Piece color={color} type={type} />
        </span>
      ))}
    </div>
  );
});
