import type { Side } from "@/core";
import { SideDot } from "../player-row/PlayerRow";

export interface ScoreCardProps {
  name: string;
  side: Side;
  /** 0 to 100. Shown with one decimal. */
  accuracy: number;
  rating?: number;
  /** The rating this game looked like. */
  playedLike?: number;
}

export function ScoreCard({
  name,
  side,
  accuracy,
  rating,
  playedLike,
}: ScoreCardProps) {
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-md bg-inset px-12 py-12">
      <span className="flex items-center gap-8 type-label-m text-primary">
        <SideDot side={side} />
        <span className="truncate">{name}</span>
      </span>
      <span className="type-numeral-s text-primary">{accuracy.toFixed(1)}</span>
      <span className="type-caption text-secondary">Accuracy</span>
      <span className="flex flex-col gap-2 pt-6 type-body-s text-secondary">
        {rating !== undefined && <span>Rating {rating}</span>}
        {playedLike !== undefined && (
          <span>Played like {Math.round(playedLike)}</span>
        )}
      </span>
    </div>
  );
}
