import { useEffect, useRef } from "react";
import type { Side } from "@/core";
import { cx } from "../lib/cx";
import { Piece } from "../piece/Piece";
import type { PromotionPiece } from "./Board";
import { type Square, toXY } from "./position";

const CHOICES: PromotionPiece[] = ["queen", "knight", "rook", "bishop"];

/** Opens over the squares below the pawn, queen first. */
export function PromotionPicker({
  square,
  orientation,
  onChoose,
  onCancel,
}: {
  square: Square;
  orientation: Side;
  onChoose: (piece: PromotionPiece) => void;
  onCancel: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  const [x, y] = toXY(square, orientation);
  const color: Side = square.endsWith("8") ? "white" : "black";
  const choices = y === 0 ? CHOICES : [...CHOICES].reverse();

  return (
    <div
      className="absolute inset-0 rounded-sm bg-overlay appear"
      onPointerDown={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onCancel();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onCancel();
      }}
    >
      <div
        role="group"
        aria-label="Promote to"
        className="absolute left-0 flex h-1/2 w-1/8 flex-col"
        style={{
          top: y === 0 ? 0 : "50%",
          transform: `translateX(${x * 100}%)`,
        }}
      >
        {choices.map((piece) => (
          <button
            key={piece}
            ref={piece === "queen" ? first : undefined}
            type="button"
            aria-label={piece[0].toUpperCase() + piece.slice(1)}
            onClick={() => onChoose(piece)}
            className={cx(
              "grid min-h-0 flex-1 cursor-pointer place-items-center focus-ring-inset wash",
              piece === "queen" ? "bg-signal" : "bg-surface"
            )}
          >
            <Piece color={color} type={piece} />
          </button>
        ))}
      </div>
    </div>
  );
}
