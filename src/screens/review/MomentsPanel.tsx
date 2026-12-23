import type { Dispatch } from "react";
import type { GameRecord } from "@/core";
import type { KeyMoment } from "@/lib/explain";
import { Headline, KeyMoments, type Moment } from "@/ui";
import type { MoveComment } from "./commentary";
import { moveLabel } from "./describe";
import type { ReviewAction } from "./reviewState";

export function MomentsPanel({
  game,
  moments,
  comments,
  open,
  dispatch,
}: {
  game: GameRecord;
  /** Missing for the moment it takes to find them. */
  moments?: KeyMoment[];
  /** The AI's words about the same moves, where there are any. */
  comments: Record<number, MoveComment>;
  open?: number;
  dispatch: Dispatch<ReviewAction>;
}) {
  if (!moments) return null;
  if (!moments.length) {
    return (
      <Headline size="panel" first="No big moments" second="in this game." />
    );
  }

  const toCard = (moment: KeyMoment): Moment => {
    const { ply, quality, kind, title, better, lesson } = moment;
    const comment = comments[ply];
    return {
      id: ply,
      move: moveLabel(game, ply, game.moves[ply - 1]),
      quality,
      title,
      note: moment.isTurningPoint ? "Turning point" : undefined,
      parts: [
        {
          heading: kind === "find" ? "Why it was good" : "What happened",
          text: comment?.detail ?? moment.happened,
        },
        ...(better
          ? [
              {
                heading: `Better was ${better.move}`,
                text: comment?.better ?? better.text,
              },
            ]
          : []),
        { heading: "What to learn", text: lesson },
      ].filter(({ text }) => text),
      action: better && {
        label: `Show me ${better.move}`,
        onSelect: () => dispatch({ type: "openLine", index: 0, base: ply - 1 }),
      },
    };
  };

  return (
    <KeyMoments
      moments={moments.map(toCard)}
      open={open}
      onOpen={(ply) => dispatch({ type: "moment", ply })}
    />
  );
}
