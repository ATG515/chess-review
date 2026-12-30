import { useState } from "react";
import type { Side } from "@/core";
import { routes } from "@/config/routes";
import { COURSES, type CourseSummary } from "@/lib/learn";
import { dueAt, type OpeningProgress } from "@/lib/progress";
import {
  Button,
  Dialog,
  FilterChips,
  Headline,
  IconButton,
  MiniBoard,
  OpeningCard,
  SegmentedControl,
} from "@/ui";
import {
  findNextReply,
  findOpeningHead,
  labelOf,
  lineStates,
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
      {known ? <Choose known={known} /> : <Top />}
    </div>
  );
}

/** The question, and who these openings are for. */
function Top() {
  const [isOpen, setOpen] = useState(false);
  const label = "Who this is for";
  const open = () => setOpen(true);
  return (
    <div className="flex items-start justify-between gap-16">
      <Headline first="Which opening will" second="you learn?" size="screen" />
      <span className="hidden shrink-0 tablet:block">
        <Button
          label={label}
          variant="ghost"
          leadingIcon="info"
          onClick={open}
        />
      </span>
      <span className="shrink-0 tablet:hidden">
        <IconButton icon="info" label={label} onClick={open} />
      </span>
      <Dialog
        open={isOpen}
        onClose={() => setOpen(false)}
        title={label}
        body="Learn Openings is for beginner and intermediate players, not for professionals. It isn’t an in-depth openings database."
      >
        <p className="type-body-m text-secondary">
          It’s here to help you reach a rating of 1600 to 2000. To go above
          that, you’ll need deeper study than this.
        </p>
      </Dialog>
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
      <Top />
      <div className="flex flex-col gap-16 desktop:flex-row-reverse desktop:items-start">
        {(going || due) && (
          <aside className="flex flex-col gap-16 desktop:w-panel-side desktop:shrink-0">
            {going && <CarryOn {...going} />}
            {due && <Due {...due} />}
          </aside>
        )}
        <section className="flex min-w-0 flex-1 flex-col gap-20 rounded-2xl bg-surface p-12 shadow-elevation-1 tablet:p-16 desktop:p-28">
          <div className="flex flex-col items-start gap-16 tablet:flex-row-reverse tablet:items-center tablet:justify-between">
            <SegmentedControl
              label="You play"
              items={SIDES}
              value={side}
              onChange={setSide}
            />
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
          </div>
          <ul className="board-cards">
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
                    lines={lineStates(replies, progress)}
                    isStarted={!!progress}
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

/** The opening with the most lines to practise again, seen or learnt. */
const findDue = (known: OpeningProgress[], now: Date) =>
  known
    .flatMap((progress) => {
      const opening = CHOICES.find(({ id }) => id === progress.opening);
      const count = progress.seen.filter(({ moves }) => {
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
          {one ? "line" : "lines"} you’ve seen in {opening.name}{" "}
          {one ? "is" : "are"} due for practice today.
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
  opening: { id, name, side, start },
  reply,
}: {
  opening: Choice;
  reply: string;
}) {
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
