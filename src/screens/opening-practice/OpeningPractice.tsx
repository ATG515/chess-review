import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  Board,
  BoardControlBar,
  BoardLayout,
  type BoardProps,
  Button,
  ExplanationCard,
  IconButton,
  MovesGrid,
} from "@/ui";
import { useFrame } from "../frame";
import { legalMovesFrom, squaresOf } from "../practice/practiceMove";
import { useBoardKeys } from "../useBoardKeys";
import { describePractice, type PracticeWords } from "./describe";
import {
  type Course,
  movesBefore,
  nameMove,
  type PracticeLine,
  sideOf,
} from "./lines";
import { type LineResult, type PracticeState, wanted } from "./practice";
import { PracticeEnd } from "./PracticeEnd";
import { boardAt, useOpeningPractice } from "./useOpeningPractice";

export interface OpeningPracticeProps {
  /** "Italian Game". */
  name: string;
  course: Course;
  lines: PracticeLine[];
  /** The opening's own screen. */
  backTo: string;
  onLineEnd: (result: LineResult) => void;
  onRestart: () => void;
}

/** The learning board without the answers: the same places, from memory. */
export function OpeningPractice(props: OpeningPracticeProps) {
  const { course, lines, onLineEnd } = props;
  const practice = useOpeningPractice(course, lines, onLineEnd);
  return practice.state.isDone ? (
    <PracticeEnd {...props} results={practice.state.results} />
  ) : (
    <Practising {...props} practice={practice} />
  );
}

type Practice = ReturnType<typeof useOpeningPractice>;

function Practising({
  name,
  course,
  backTo,
  practice,
}: OpeningPracticeProps & { practice: Practice }) {
  useFrame({ title: "Practice", board: true, tabBar: false });
  const router = useRouter();
  const { state, line, tryMove } = practice;
  const { index, step, phase, lines } = state;
  const you = sideOf(course);
  const [flipped, setFlipped] = useState(false);

  const played = useMemo(
    () => movesBefore(course, line, step),
    [course, line, step]
  );
  const moves = phase.name === "tried" ? [...played, phase.tried.san] : played;

  // Looking back is always allowed. Anything new brings the board forward.
  const [look, setLook] = useState<{ at: number; from: string }>();
  const now = `${index} ${step} ${phase.name}`;
  const ply = look?.from === now ? look.at : moves.length;
  const isBack = ply < moves.length;
  const lookAt = (at: number) =>
    setLook({ at: Math.max(0, Math.min(moves.length, at)), from: now });

  useBoardKeys({
    ArrowLeft: () => lookAt(ply - 1),
    ArrowRight: () => lookAt(ply + 1),
    ArrowUp: () => lookAt(0),
    ArrowDown: () => lookAt(moves.length),
    f: () => setFlipped((is) => !is),
  });

  const board = isBack
    ? { ...boardAt(moves.slice(0, ply)), label: `Board after move ${ply}` }
    : describeBoard(course, state, played);
  const bottom = flipped === (you === "white") ? "black" : "white";

  return (
    <BoardLayout
      header={
        <div className="flex h-control-lg items-center gap-12">
          <IconButton
            icon="arrow-left"
            label="Back to the opening"
            variant="secondary"
            size="large"
            onClick={() => void router.push(backTo)}
          />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate type-title-m text-primary">Practice</h1>
            <p className="truncate type-body-s text-secondary">
              {name}, branch {index + 1} of {lines.length}
            </p>
          </div>
        </div>
      }
      board={
        <Board
          {...board}
          game={String(index)}
          orientation={bottom}
          onMove={(move) => void tryMove(move)}
        />
      }
      controls={
        <BoardControlBar
          position={
            ply ? nameMove({ start: "" }, ply - 1, moves[ply - 1]) : "Start"
          }
          atStart={ply === 0}
          atEnd={!isBack}
          onFirst={() => lookAt(0)}
          onPrevious={() => lookAt(ply - 1)}
          onNext={() => lookAt(ply + 1)}
          onLast={() => lookAt(moves.length)}
          onFlip={() => setFlipped((is) => !is)}
        />
      }
      panel={
        <div className="flex h-full flex-col gap-16 desktop:pt-76">
          <Explanation
            words={describePractice(course, state)}
            about={`${index} ${phase.name}`}
          />
          <section className="flex shrink-0 flex-col gap-16 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
            <Actions practice={practice} course={course} />
          </section>
          <section
            aria-label="Moves"
            className="relative hidden min-h-128 flex-1 overflow-hidden rounded-2xl bg-surface shadow-elevation-1 desktop:block"
          >
            {/* Out of the flow, so a long line scrolls and the page stays put. */}
            <div className="absolute inset-0 flex flex-col">
              <MovesGrid
                white={you === "white" ? "You" : "White"}
                black={you === "black" ? "You" : "Black"}
                moves={moves.map((san) => ({ san }))}
                ply={ply}
                onSelect={lookAt}
              />
            </div>
          </section>
        </div>
      }
    />
  );
}

/** The black card. It takes the keyboard's place once a pressed button is gone. */
export function Explanation({
  words,
  about,
}: {
  words: PracticeWords;
  /** Changes with the buttons below it. */
  about: string;
}) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) {
      place.current?.focus({ preventScroll: true });
    }
  }, [about]);

  return (
    <div ref={place} tabIndex={-1} className="outline-none">
      <ExplanationCard {...words} steady />
    </div>
  );
}

function Actions({
  practice: { state, go },
  course,
}: {
  practice: Practice;
  course: Course;
}) {
  const { phase, index, lines, step } = state;
  const show = (variant?: "ghost") => (
    <Button
      key="show"
      label="Show the move"
      variant={variant}
      onClick={() => go("show")}
    />
  );
  const isLast = index + 1 === lines.length;

  switch (phase.name) {
    case "tried":
      return (
        <Choice title="Your turn again">
          <Button
            key="again"
            label="Try again"
            variant="primary"
            onClick={() => go("again")}
          />
          {show()}
        </Choice>
      );
    case "shown":
      return (
        <Choice title="This branch comes back sooner">
          <Button
            key="play"
            label={`Play ${nameMove(course, step, wanted(state)!.san)}`}
            variant="primary"
            onClick={() => go("right")}
          />
        </Choice>
      );
    case "ended":
      return (
        <Choice
          title={isLast ? "That was the last one" : "Another branch comes next"}
        >
          <Button
            key="next"
            label={isLast ? "See how it went" : "Next branch"}
            variant="primary"
            trailingIcon="arrow-right"
            onClick={() => go("next")}
          />
          {!isLast && (
            <Button key="stop" label="Stop here" onClick={() => go("stop")} />
          )}
        </Choice>
      );
    default: {
      const isHinted = phase.name === "ask" && phase.hint;
      return (
        <Choice title={isHinted ? "Still stuck?" : "Can’t remember?"}>
          {!isHinted && (
            <Button
              key="hint"
              label="Give me a hint"
              disabled={phase.name !== "ask"}
              onClick={() => go("hint")}
            />
          )}
          <Button
            key="show"
            label="Show the move"
            variant={isHinted ? undefined : "ghost"}
            disabled={phase.name === "reply"}
            onClick={() => go("show")}
          />
        </Choice>
      );
    }
  }
}

const Choice = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <>
    <h2 className="type-title-m text-primary">{title}</h2>
    <div className="flex flex-wrap gap-8">{children}</div>
  </>
);

const describeBoard = (
  course: Course,
  state: PracticeState,
  played: string[]
): Omit<BoardProps, "orientation" | "onMove"> => {
  const { phase, lines, index, step } = state;
  const at = boardAt(played);
  const label = played.length
    ? `Board after ${played[played.length - 1]}`
    : "Board";

  if (phase.name === "thinking") {
    return {
      fen: phase.fen,
      lastMove: squaresOf(phase.uci),
      label: "Board after the move you tried",
    };
  }
  if (phase.name === "tried") {
    const { fen, uci, san, sound, reply } = phase.tried;
    return {
      fen,
      lastMove: squaresOf(uci),
      label: `Board after ${san}`,
      quality: sound ? undefined : "mistake",
      arrows: reply ? [{ ...squaresOf(reply), kind: "threat" }] : [],
    };
  }

  const answer = wanted(state);
  if (phase.name === "ended" || phase.name === "reply" || !answer) {
    return { ...at, label };
  }
  const { lastMove: target } = boardAt([...played, answer.san]);
  if (phase.name === "shown") {
    return { ...at, label, arrows: [{ ...target!, kind: "best" }] };
  }
  const threats = lines[index].path[step - 1].marks?.arrows?.filter(
    ({ kind }) => kind === "threat"
  );
  return {
    ...at,
    label: `${label}. Find ${sideOf(course) === "white" ? "White" : "Black"}’s move`,
    legalMoves: legalMovesFrom(at.fen),
    ...(phase.hint && {
      rings: [{ square: target!.from, kind: "hint" }],
      arrows: threats,
    }),
  };
};
