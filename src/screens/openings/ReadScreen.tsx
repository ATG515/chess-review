import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { BoardMarks, ShownIdea, Words } from "@/lib/learn";
import { progress as saved } from "@/lib/progress";
import {
  Button,
  Icon,
  IdeaList,
  SegmentedControl,
  SideDot,
  StepBar,
} from "@/ui";
import { cx } from "../cx";
import {
  labelOf,
  nameOf,
  otherSide,
  print,
  replayMoves,
  sideAt,
  splitMoves,
} from "./course";
import { OpeningBoard } from "./OpeningBoard";
import { pagesOf, STEPS } from "./readingPages";
import { saveQuietly } from "./useOpenings";
import { type OpeningPageProps, WithOpening } from "./WithOpening";

export const ReadScreen = () => (
  <WithOpening>
    {(props) => <Reading key={props.opening.id} {...props} />}
  </WithOpening>
);

/** What each step teaches. */
const HEADINGS = [
  "Why play it",
  "The main line",
  "The pawn structure",
  "Key squares and pieces",
  "Plans for both sides",
];

/** What is on the board: the moves to it, and what to point at. */
interface Shown {
  moves: string[];
  marks?: BoardMarks;
  pawnsOnly?: boolean;
}

function Reading({
  opening: { id, name, side },
  course,
  lesson,
  lines,
  progress,
}: OpeningPageProps) {
  const router = useRouter();
  const pages = pagesOf(course);
  const [page, setPage] = useState(0);
  const { step, picked, plan } = pages[page];
  const isLast = page === pages.length - 1;
  // Counted back from the last move, so a new board starts at its end.
  const [back, setBack] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => saveQuietly(saved.startOpening(id)), [id]);

  const them = nameOf(otherSide(side));
  const listed = lesson.mainLine.moves.slice(0, course.mainLine.upTo);
  const mainLine = listed.map(({ san }) => san);

  const ideas = [
    undefined,
    undefined,
    course.pawns,
    course.keys,
    course.plans[plan],
  ][step];
  const idea = ideas?.items[picked];
  const words: Words = ideas ?? (step === 0 ? course.about : course.mainLine);
  const shown = ((): Shown => {
    if (step === 0) {
      return { moves: splitMoves(course.start), marks: course.about.marks };
    }
    if (step === 1) return { moves: mainLine };
    return {
      moves: idea?.moves
        ? splitMoves(idea.moves)
        : step === 2
          ? splitMoves(course.pawns.moves)
          : mainLine,
      marks: idea?.marks,
      pawnsOnly: step === 2,
    };
  })();

  const { fens, moves } = replayMoves(shown.moves);
  const ply = Math.max(moves.length - back, 0);
  const fen = fens[ply];

  const show = (next: number) => {
    setPage(next);
    // The main line is read from its first move.
    setBack(pages[next].step === 1 ? mainLine.length - 1 : 0);
  };
  const pick = (index: number, from = plan) =>
    show(
      pages.findIndex(
        (one) => one.step === step && one.plan === from && one.picked === index
      )
    );
  const finish = () => saveQuietly(saved.finishReading(id));

  const list = (items: ShownIdea[], label: string) => (
    <IdeaList
      label={label}
      items={items}
      selected={picked}
      onSelect={(index) => pick(index)}
    />
  );

  return (
    <OpeningBoard
      title={name}
      subtitle={`You play ${nameOf(side)}`}
      back={
        progress?.readAt
          ? { label: `Back to ${name}`, href: routes.opening(id) }
          : { label: "Back to Learn Openings", href: routes.openings }
      }
      links={[
        {
          label: "Skip to the board",
          icon: "arrow-right",
          href: routes.openingBoard(id),
          onClick: finish,
        },
      ]}
      board={{
        fen: shown.pawnsOnly ? keepPawns(fen) : fen,
        game: `${step}`,
        orientation: flipped ? otherSide(side) : side,
        lastMove: step === 1 ? moves[ply - 1] : undefined,
        ...(back === 0 && shown.marks),
      }}
      moves={shown.moves}
      ply={ply}
      onStep={(next) => setBack(moves.length - next)}
      onFlip={() => setFlipped(!flipped)}
      fill
    >
      <section className="flex flex-1 flex-col justify-between gap-32 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-28">
        <div className="flex flex-col gap-20">
          <div className="flex flex-col gap-12">
            <div className="flex flex-col gap-4">
              <h2 className="type-h2 text-primary">{HEADINGS[step]}</h2>
              <p className="type-accent-quote text-accent">
                {words.first} {words.second}
              </p>
            </div>
            <p className="type-body-l text-secondary">{words.text}</p>
          </div>
          {step > 0 && (
            <p className="type-body-s text-secondary">
              Press one to see it on the board
            </p>
          )}
          {step === 0 && (
            <>
              <ul className="flex flex-col gap-20">
                {course.about.why.map(({ icon, title, text }) => (
                  <li key={title} className="flex items-start gap-16">
                    <span className="grid h-20 place-items-center text-secondary">
                      <Icon name={icon} />
                    </span>
                    <div className="flex flex-1 flex-col gap-4">
                      <p className="type-title-m text-primary">{title}</p>
                      <p className="type-body-m text-secondary">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {step === 1 && (
            <>
              <ol className="-mx-12 -my-8 flex flex-col">
                {listed.map(({ san, why }, index) => (
                  <li key={index}>
                    <button
                      type="button"
                      aria-current={index + 1 === ply ? "step" : undefined}
                      onClick={() => setBack(moves.length - index - 1)}
                      className={cx(
                        "flex min-h-32 w-full cursor-pointer items-center gap-12 rounded-md px-12 py-6 text-left focus-ring-inset wash",
                        index + 1 === ply && "bg-signal-subtle"
                      )}
                    >
                      <SideDot side={sideAt(index)} />
                      <span className="w-64 shrink-0 type-mono-notation text-primary">
                        {labelOf(index, san)}
                      </span>
                      <span className="min-w-0 flex-1 type-body-m text-secondary">
                        {print(why)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
          {step === 2 && <>{list(course.pawns.items, "The pawns")}</>}
          {step === 3 && (
            <>{list(course.keys.items, "Key squares and pieces")}</>
          )}
          {step === 4 && (
            <>
              <SegmentedControl
                label="Whose plan"
                items={[
                  { value: "mine", label: "Your plan" },
                  { value: "theirs", label: `${them}’s plan` },
                ]}
                value={plan}
                onChange={(next) => pick(0, next)}
                fullWidth
              />
              {list(
                course.plans[plan].items,
                plan === "mine" ? "Your plan" : `${them}’s plan`
              )}
            </>
          )}
          {step === 0 && <Results side={side} club={lines.games.club} />}
        </div>
        <div className="flex flex-col gap-20">
          <StepBar
            label="Reading"
            steps={Array.from({ length: STEPS }, (_, index) =>
              index < step ? "done" : index === step ? "current" : "waiting"
            )}
          />
          <div className="flex items-center gap-8">
            <Button
              label={isLast ? "Learn it on the board" : "Next"}
              variant="primary"
              trailingIcon="arrow-right"
              onClick={() => {
                if (!isLast) return show(page + 1);
                finish();
                void router.push(routes.openingBoard(id));
              }}
            />
            {page > 0 && (
              <Button
                label="Back"
                variant="ghost"
                onClick={() => show(page - 1)}
              />
            )}
            <p aria-hidden className="ml-auto type-body-s text-secondary">
              {step + 1} of {STEPS}
            </p>
          </div>
        </div>
      </section>
    </OpeningBoard>
  );
}

function Results({
  side,
  club: { total, whiteWins, blackWins },
}: {
  side: "white" | "black";
  club: { total: number; whiteWins: number; blackWins: number };
}) {
  const share = (won: number) => Math.round((100 * won) / total);
  const white = side === "white";
  return (
    <div className="flex items-center gap-20">
      <span className="type-numeral-l text-primary">
        {share(white ? whiteWins : blackWins)}%
      </span>
      <p className="type-body-m text-secondary">
        of {total.toLocaleString("en-GB")} club games were won by {nameOf(side)}
        , and {share(white ? blackWins : whiteWins)}% by{" "}
        {nameOf(otherSide(side))}.
      </p>
    </div>
  );
}

/** Takes off everything but the pawns and the kings. */
const keepPawns = (fen: string) => {
  const [rows, ...rest] = fen.split(" ");
  const kept = rows
    .replace(/\d/g, (count) => "1".repeat(Number(count)))
    .replace(/[^1/kp]/gi, "1")
    .replace(/1+/g, (empty) => String(empty.length));
  return [kept, ...rest].join(" ");
};
