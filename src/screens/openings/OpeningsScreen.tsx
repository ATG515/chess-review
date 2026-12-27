import { useState } from "react";
import type { Side } from "@/core";
import { routes } from "@/config/routes";
import { COURSES, type CourseSummary } from "@/lib/learn";
import { dueAt, type OpeningProgress } from "@/lib/progress";
import {
  Button,
  FilterChips,
  Headline,
  MiniBoard,
  OpeningCard,
  SegmentedControl,
} from "@/ui";
import {
  countLearnt,
  findNextReply,
  findOpeningHead,
  labelOf,
  nameOf,
  otherSide,
  type OpeningHead,
  replayMoves,
  splitMoves,
} from "./course";
import { useOpeningProgress } from "./useOpenings";

interface Choice extends OpeningHead, Omit<CourseSummary, "id"> {
  /** The player's own first move, with its number: "1.e4", "1…c6". */
  first: string;
}

const CHOICES: Choice[] = COURSES.flatMap((course) => {
  const head = findOpeningHead(course.id);
  if (!head) return [];
  const index = head.side === "white" ? 0 : 1;
  const first = labelOf(index, splitMoves(course.start)[index]);
  return [{ ...course, ...head, first }];
});

const SIDES = [
  { value: "white" as const, label: "White" },
  { value: "black" as const, label: "Black" },
];

/** The filter that leaves every first move in. */
const ALL = "all";

/** "1.e4 e5 2.Nf3", or "1…e5 2.Nf3" when the filter already says 1.e4. */
const printMoves = ({ start, side }: Choice, filter: string) => {
  const skipsFirst = side === "white" && filter !== ALL;
  return splitMoves(start)
    .map((san, index) =>
      index % 2 && !(skipsFirst && index === 1) ? san : labelOf(index, san)
    )
    .slice(skipsFirst ? 1 : 0)
    .join(" ");
};

export function OpeningsScreen() {
  const known = useOpeningProgress();
  return (
    <div className="flex flex-col gap-28 pt-8">
      {known ? (
        <Choose known={known} />
      ) : (
        <Headline
          first="Which opening will"
          second="you learn?"
          size="screen"
        />
      )}
    </div>
  );
}

function Choose({ known }: { known: OpeningProgress[] }) {
  const progressOf = (id: string) =>
    known.find(({ opening }) => opening === id);
  const latest = known.flatMap(
    ({ opening }) => CHOICES.find(({ id }) => id === opening) ?? []
  );
  const going = latest.find(({ id, replies }) =>
    findNextReply(replies, progressOf(id))
  );
  const due = findDue(known, new Date());
  // Comes back to where the player was busy last.
  const [side, setSide] = useState<Side>(latest[0]?.side ?? "white");
  const [picked, setPicked] = useState(ALL);

  const forSide = CHOICES.filter((choice) => choice.side === side);
  const firsts = [...new Set(forSide.map(({ first }) => first))];
  const first = firsts.includes(picked) ? picked : ALL;
  const shown = forSide.filter(
    (choice) => first === ALL || choice.first === first
  );

  return (
    <>
      <div className="flex flex-col items-start gap-16 tablet:flex-row tablet:items-end tablet:justify-between">
        <Headline
          first="Which opening will"
          second="you learn?"
          size="screen"
        />
        <SegmentedControl
          label="You play"
          items={SIDES}
          value={side}
          onChange={setSide}
        />
      </div>
      <div className="flex flex-col gap-16 desktop:flex-row-reverse desktop:items-start">
        {(going || due) && (
          <aside className="flex flex-col gap-16 desktop:w-panel-side desktop:shrink-0">
            {going && (
              <CarryOn opening={going} progress={progressOf(going.id)!} />
            )}
            {due && <Due {...due} />}
          </aside>
        )}
        <section className="flex min-w-0 flex-1 flex-col gap-20 rounded-2xl bg-surface p-16 shadow-elevation-1 desktop:p-28">
          {firsts.length > 0 && (
            <div className="flex flex-col gap-8 tablet:flex-row tablet:items-center tablet:gap-16">
              <p className="shrink-0 type-body-s text-secondary">
                Your first move
              </p>
              <FilterChips
                label="Your first move"
                chips={[
                  { value: ALL, label: "All" },
                  ...firsts.map((move) => ({ value: move, label: move })),
                ]}
                value={first}
                onChange={setPicked}
              />
            </div>
          )}
          {shown.length ? (
            <ul className="grid gap-12 tablet:grid-cols-2">
              {shown.map((choice) => {
                const { id, name, tagline, start, replies } = choice;
                const progress = progressOf(id);
                return (
                  <li key={id} className="grid">
                    <OpeningCard
                      name={name}
                      moves={printMoves(choice, first)}
                      tagline={tagline}
                      fen={replayMoves(splitMoves(start)).fens.at(-1)!}
                      side={choice.side}
                      lines={replies.length}
                      learnt={countLearnt(replies, progress)}
                      href={
                        progress
                          ? routes.opening(id)
                          : routes.openingReading(id)
                      }
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="type-body-m text-secondary">
              Openings for {nameOf(side)} are on the way.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

/** The opening with the most lines that are fading. */
const findDue = (known: OpeningProgress[], now: Date) =>
  known
    .flatMap((progress) => {
      const opening = CHOICES.find(({ id }) => id === progress.opening);
      const count = progress.learnt.filter(({ moves }) => {
        const at = dueAt(progress, moves);
        return at && at <= now;
      }).length;
      return opening && count ? [{ opening, count }] : [];
    })
    .sort((a, b) => b.count - a.count)[0];

function Due({ opening, count }: { opening: Choice; count: number }) {
  const one = count === 1;
  return (
    <section className="flex flex-col items-start gap-16 rounded-2xl bg-surface p-24 shadow-elevation-1">
      <div className="flex items-center gap-16">
        <span className="type-numeral-l text-primary">{count}</span>
        <p className="type-body-m text-secondary">
          {one ? "line" : "lines"} you’ve learnt in {opening.name}{" "}
          {one ? "is" : "are"} due for another go today.
        </p>
      </div>
      <Button
        label={one ? "Practise it" : `Practise these ${count}`}
        trailingIcon="arrow-right"
        href={routes.openingPractice(opening.id)}
      />
    </section>
  );
}

function CarryOn({
  opening: { id, name, side, start, replies },
  progress,
}: {
  opening: Choice;
  progress: OpeningProgress;
}) {
  const reply = findNextReply(replies, progress)!;
  const moves = splitMoves(start);
  const { fens, moves: played } = replayMoves([...moves, reply]);
  return (
    <div className="flex flex-col gap-20 rounded-2xl bg-ink p-24 text-on-ink shadow-elevation-1">
      <h2 className="type-title-m">{name}</h2>
      <div className="flex items-center gap-16">
        <span className="w-128 shrink-0">
          <MiniBoard
            fen={fens.at(-1)!}
            lastMove={played.at(-1)}
            orientation={side}
          />
        </span>
        <p className="type-title-l">
          Next, what to do when {nameOf(otherSide(side))} plays{" "}
          <span className="whitespace-nowrap">
            {labelOf(moves.length, reply)}.
          </span>
        </p>
      </div>
      <Button
        label="Carry on"
        variant="primary"
        trailingIcon="arrow-right"
        fullWidth
        href={routes.opening(id)}
      />
    </div>
  );
}
