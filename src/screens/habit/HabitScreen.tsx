import { useRouter } from "next/router";
import { startTransition, useLayoutEffect, useRef, useState } from "react";
import { routes } from "@/config/routes";
import {
  type Finding,
  getMomentId,
  type HabitKind,
  type MoveInGame,
} from "@/lib/stats";
import { Button, Headline, IconButton, MoveCard } from "@/ui";
import { describeHabit, describeMove } from "./describeHabit";

/** A few at a time, so that opening the list stays quick. */
const SHOWN_AT_ONCE = 12;

/** The move opened last, so that coming back carries on from there. */
let lastOpened: string | undefined;

/** Every move behind one card on Home, each a way into its game. */
export function HabitScreen({ finding }: { finding: Finding }) {
  const router = useRouter();
  const { kind, moves } = finding;
  const { headline, note, practise } = describeHabit(finding);
  const [cameFrom] = useState(() =>
    moves.findIndex((move) => getMomentId(move) === lastOpened)
  );
  const [shown, setShown] = useState(
    () =>
      Math.ceil((cameFrom + 1) / SHOWN_AT_ONCE) * SHOWN_AT_ONCE || SHOWN_AT_ONCE
  );
  const [now] = useState(() => new Date());
  const place = useRef<HTMLLIElement>(null);

  useLayoutEffect(() => {
    lastOpened = undefined;
    place.current?.scrollIntoView({ block: "center" });
  }, []);

  const left = moves.length - shown;
  return (
    <div className="flex flex-col gap-16 desktop:gap-32">
      <div className="flex flex-col gap-16">
        <IconButton
          icon="arrow-left"
          label="Back to Home"
          variant="secondary"
          onClick={() => void router.push(routes.home)}
        />
        <Headline
          size="screen"
          first={headline.first}
          second={headline.second}
        />
        <div className="flex flex-col items-start justify-between gap-16 tablet:flex-row tablet:items-center">
          <p className="type-body-m text-secondary">{note}</p>
          {practise && (
            <Button
              {...practise}
              variant="primary"
              trailingIcon="arrow-right"
            />
          )}
        </div>
      </div>

      <ul className="grid gap-16 tablet:grid-cols-2 desktop:grid-cols-3">
        {moves.slice(0, shown).map((move, index) => (
          <li
            key={getMomentId(move)}
            ref={index === cameFrom ? place : undefined}
            className="min-w-0 transition-opacity motion-panel starting:opacity-0"
          >
            <OneMove move={move} habit={kind} now={now} />
          </li>
        ))}
      </ul>

      {left > 0 && (
        <div className="flex justify-center">
          <Button
            label={`Show ${Math.min(left, SHOWN_AT_ONCE)} more`}
            // In small pieces, so that nothing on the page waits for the boards.
            onClick={() =>
              startTransition(() => setShown(shown + SHOWN_AT_ONCE))
            }
          />
        </div>
      )}
    </div>
  );
}

/** On its own, so that the page can take a breath between two of them. */
function OneMove({
  move,
  habit,
  now,
}: {
  move: MoveInGame;
  habit: HabitKind;
  now: Date;
}) {
  return (
    <MoveCard
      {...describeMove(move, habit, now)}
      onOpen={() => {
        lastOpened = getMomentId(move);
      }}
    />
  );
}
