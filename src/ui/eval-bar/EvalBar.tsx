import type { EngineScore, Side } from "@/core";
import { cx } from "../lib/cx";

export interface EvalBarProps {
  score: EngineScore;
  /** White's chance of winning, 0 to 100. Sets how full the bar is. */
  whiteWinChance: number;
  /** The side at the bottom, the same as the board's. */
  orientation?: Side;
  /** Lies above the board on a phone, with your side on the left. */
  flat?: boolean;
}

/** "+0.8" from White's side, "M3" for mate. */
export function formatScore({ cp = 0, mate }: EngineScore): string {
  if (mate !== undefined) return `M${Math.abs(mate)}`;
  // From 100 on, the part after the dot says nothing and takes up room.
  const pawns = (cp / 100).toFixed(Math.abs(cp) < 9995 ? 1 : 0);
  if (Number(pawns) === 0) return "0.0";
  return cp > 0 ? `+${pawns}` : pawns.replace("-", "−");
}

/** "White is ahead by 0.8". */
export const describeScore = ({ cp = 0, mate }: EngineScore) => {
  const side = (mate ?? cp) >= 0 ? "White" : "Black";
  if (mate !== undefined) return `${side} mates in ${Math.abs(mate)}`;
  if (Math.abs(cp) < 5) return "Even";
  return `${side} is ahead by ${(Math.abs(cp) / 100).toFixed(1)}`;
};

/**
 * Fills the height it is given: put it beside the board in the same row. A flat
 * one fills the width.
 */
export function EvalBar({
  score,
  whiteWinChance,
  orientation = "white",
  flat = false,
}: EvalBarProps) {
  const whiteAhead = whiteWinChance >= 50;
  const whiteIsYou = orientation === "white";
  /** The score stands at the end of the side that is ahead. */
  const atYourEnd = whiteAhead === whiteIsYou;
  const share = whiteWinChance / 100;
  return (
    <div
      role="img"
      aria-label={describeScore(score)}
      className={cx(
        "relative shrink-0 overflow-hidden rounded-xs border border-default bg-eval-black",
        flat ? "h-20 w-full" : "h-full w-36"
      )}
    >
      <span
        className={cx(
          "absolute inset-0 bg-eval-white eval-fill",
          flat
            ? whiteIsYou
              ? "origin-left"
              : "origin-right"
            : whiteIsYou
              ? "origin-bottom"
              : "origin-top"
        )}
        style={{ transform: flat ? `scaleX(${share})` : `scaleY(${share})` }}
      />
      <span
        className={cx(
          "absolute bg-graph-midline",
          flat ? "inset-y-0 left-1/2 w-1" : "inset-x-0 top-1/2 h-1"
        )}
      />
      <span
        className={cx(
          "absolute type-label-xs",
          flat
            ? cx(
                "inset-y-0 flex items-center",
                atYourEnd ? "left-8" : "right-8"
              )
            : cx("inset-x-0 text-center", atYourEnd ? "bottom-4" : "top-4"),
          whiteAhead ? "text-eval-text-on-white" : "text-eval-text-on-black"
        )}
      >
        {formatScore(score)}
      </span>
    </div>
  );
}
