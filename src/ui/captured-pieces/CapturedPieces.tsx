import { memo } from "react";
import type { Side } from "@/core";
import { Piece, type PieceRole } from "../piece/Piece";
import { capturedBy } from "./captured";

export interface CapturedPiecesProps {
  fen: string;
  /** The side that took them. */
  side: Side;
}

const NUMBER = [
  "",
  "a",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
];

const describe = (pieces: PieceRole[], ahead: number) => {
  const words = [...new Set(pieces)].map((type) => {
    const count = pieces.filter((other) => other === type).length;
    return `${NUMBER[count]} ${type}${count > 1 ? "s" : ""}`;
  });
  return `Captured: ${words.join(", ")}.${ahead ? ` Up ${ahead}.` : ""}`;
};

export const CapturedPieces = memo(function CapturedPieces({
  fen,
  side,
}: CapturedPiecesProps) {
  const { pieces, ahead } = capturedBy(fen, side);
  if (!pieces.length && !ahead) return null;
  return (
    <span
      role="img"
      aria-label={describe(pieces, ahead)}
      className="flex min-w-0 items-center gap-6"
    >
      <span className="flex overflow-hidden">
        {pieces.map((type, i) => (
          <span key={i} className="-mr-2 size-16 shrink-0">
            <Piece color={side === "white" ? "black" : "white"} type={type} />
          </span>
        ))}
      </span>
      {ahead > 0 && (
        <span className="type-mono-meta text-secondary">+{ahead}</span>
      )}
    </span>
  );
});
