import type { Side } from "@/core";

export type PieceRole =
  "pawn" | "knight" | "bishop" | "rook" | "queen" | "king";

export interface PieceProps {
  color: Side;
  type: PieceRole;
}

const LETTER: Record<PieceRole, string> = {
  pawn: "P",
  knight: "N",
  bishop: "B",
  rook: "R",
  queen: "Q",
  king: "K",
};

export const pieceImage = (color: Side, type: PieceRole) =>
  `/piece/cburnett/${color === "white" ? "w" : "b"}${LETTER[type]}.svg`;

/** Fills the box it is put in. Always decorative: the square or label says what it is. */
export function Piece({ color, type }: PieceProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={pieceImage(color, type)}
      alt=""
      draggable={false}
      className="pointer-events-none block size-full select-none"
    />
  );
}
