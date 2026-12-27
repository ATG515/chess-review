import { type ReactNode, useState } from "react";
import type { Side } from "@/core";
import { routes } from "@/config/routes";
import { COURSES, type CourseSummary } from "@/lib/learn";
import { dueAt, type OpeningProgress } from "@/lib/progress";
import {
  Button,
  FilterChips,
  Headline,
  OpeningCard,
  SegmentedControl,
} from "@/ui";
import { cx } from "../cx";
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

/** "1.e4 e5 2.Nf3". */
const printMoves = (start: string) =>
  splitMoves(start)
    .map((san, index) => (index % 2 ? san : labelOf(index, san)))
    .join(" ");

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
  const going = latest.flatMap((opening) => {
    const reply = findNextReply(opening.replies, progressOf(opening.id));
    return reply ? [{ opening, reply }] : [];
  })[0];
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
      <div className="flex flex-col gap-16">
        {(going || due) && (
          <div className="grid gap-12 tablet:gap-16 desktop:grid-cols-3">
            {going && (
              <div
                className={cx(
                  "grid",
                  due ? "desktop:col-span-2" : "desktop:col-span-3"
                )}
              >
                <CarryOn {...going} />
              </div>
            )}
            {due && (
              <div className={cx("grid", !going && "desktop:col-span-3")}>
                <Due {...due} />
              </div>
            )}
          </div>
        )}
        <section className="flex flex-col gap-20 rounded-2xl bg-surface p-12 shadow-elevation-1 tablet:p-16 desktop:p-28">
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
          <ul className="grid grid-cols-2 gap-12 tablet:gap-16 desktop:grid-cols-3">
            {shown.map(({ id, name, start, replies }) => {
              const progress = progressOf(id);
              const { fens, moves } = replayMoves(splitMoves(start));
              return (
                <li key={id} className="grid">
                  <OpeningCard
                    name={name}
                    moves={printMoves(start)}
                    fen={fens.at(-1)!}
                    lastMove={moves.at(-1)}
                    side={side}
                    lines={replies.length}
                    learnt={progress && countLearnt(replies, progress)}
                    href={
                      progress ? routes.opening(id) : routes.openingReading(id)
                    }
                  />
                </li>
              );
            })}
          </ul>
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
  const { id, name } = opening;
  return (
    <Strip
      title={count === 1 ? "1 line is due" : `${count} lines are due`}
      // The opening called "1…e5" goes without "the".
      text={`Learnt in ${/^\d/.test(name) ? "" : "the "}${name}.`}
    >
      <Button label="Practise" href={routes.openingPractice(id)} />
    </Strip>
  );
}

function CarryOn({
  opening: { id, name, side, start },
  reply,
}: {
  opening: Choice;
  reply: string;
}) {
  const move = labelOf(splitMoves(start).length, reply);
  return (
    <Strip
      onInk
      title={name}
      text={`Next, what to do when ${nameOf(otherSide(side))} plays ${move}.`}
    >
      <Button
        label="Carry on"
        variant="primary"
        trailingIcon="arrow-right"
        href={routes.opening(id)}
      />
    </Strip>
  );
}

function Strip({
  title,
  text,
  onInk = false,
  children,
}: {
  title: string;
  text: string;
  onInk?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        "flex items-center justify-between gap-16 rounded-2xl p-16 pl-20 shadow-elevation-1 tablet:pr-20 tablet:pl-24",
        onInk ? "bg-ink text-on-ink" : "bg-surface text-primary"
      )}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <h2 className={onInk ? "type-title-l" : "type-title-m"}>{title}</h2>
        <p
          className={
            onInk
              ? "type-body-m text-on-ink-muted"
              : "type-body-s text-secondary"
          }
        >
          {text}
        </p>
      </div>
      <span className="shrink-0">{children}</span>
    </section>
  );
}
