import { startTransition, useState } from "react";
import type { HabitKind } from "@/lib/stats";
import { InsightCard } from "@/ui";
import { describeExample, type InsightView } from "./describeInsights";

/** How far the player got in each card, for when they come back to Home. */
const places = new Map<HabitKind, number>();

/** One habit, with a way through the picked cases. */
export function Insight({ insight }: { insight: InsightView }) {
  const { id, moves, ...card } = insight;
  const [place, setPlace] = useState(() => places.get(id) ?? 0);
  const last = moves.length - 1;
  // Newer games can shorten the list meanwhile.
  const index = Math.min(place, last);
  const move = moves.at(index);

  const go = (step: 1 | -1) => {
    // Not from what is drawn: quick clicks come before the next board does.
    const from = Math.min(places.get(id) ?? 0, last);
    const next = Math.min(Math.max(from + step, 0), last);
    places.set(id, next);
    // In small pieces, so that the page stays smooth while the board is drawn.
    startTransition(() => setPlace(next));
  };
  return (
    <InsightCard
      {...card}
      example={move && describeExample(move)}
      number={index + 1}
      of={moves.length}
      onPrevious={() => go(-1)}
      onNext={() => go(1)}
    />
  );
}
