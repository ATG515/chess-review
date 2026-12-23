import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { useRouter } from "next/router";
import {
  Board,
  BoardLayout,
  type BoardProps,
  Button,
  ClassificationBadge,
  Headline,
  IconButton,
  PlayerRow,
  StepBar,
} from "@/ui";
import { useFrame } from "../frame";
import { describeTask } from "./describePractice";
import { PracticeDone } from "./PracticeDone";
import { hintFor, type PracticeMove, squaresOf } from "./practiceMove";
import { type Attempt, usePractice } from "./usePractice";

export interface PracticeSet {
  /** What the moves have in common: "You were ahead". */
  name: string;
  moves: PracticeMove[];
  /** Where the player came from: "Back to middlegame". */
  back: { label: string; href: string };
}

export interface PracticeScreenProps {
  set: PracticeSet;
  startAt?: number;
}

export function PracticeScreen({ set, startAt = 0 }: PracticeScreenProps) {
  // Another round may be about fewer moves: the ones that weren't found.
  const [round, setRound] = useState({ number: 0, moves: set.moves });
  return (
    <Round
      key={round.number}
      set={{ ...set, moves: round.moves }}
      startAt={round.number ? 0 : startAt}
      onRestart={(moves) => setRound({ number: round.number + 1, moves })}
    />
  );
}

function Round({
  set,
  startAt,
  onRestart,
}: {
  set: PracticeSet;
  startAt: number;
  onRestart: (moves: PracticeMove[]) => void;
}) {
  const practice = usePractice(set.moves, startAt);
  return practice.isDone ? (
    <PracticeDone
      moves={set.moves}
      attempts={practice.attempts}
      back={set.back}
      onRestart={onRestart}
    />
  ) : (
    <Practising set={set} practice={practice} />
  );
}

function Practising({
  set: { name, moves, back },
  practice,
}: {
  set: PracticeSet;
  practice: ReturnType<typeof usePractice>;
}) {
  useFrame({ title: "Practise", collapsed: true, tabBar: false });
  const router = useRouter();
  const { move, index, attempt, attempts, tryMove } = practice;
  const board = describeBoard(move, attempt);

  return (
    <BoardLayout
      header={
        <div className="flex h-control-lg items-center gap-12">
          <IconButton
            icon="arrow-left"
            label={back.label}
            variant="secondary"
            size="large"
            onClick={() => void router.push(back.href)}
          />
          <h1 className="hidden type-title-m text-primary tablet:block">
            Practise
          </h1>
          <div className="flex min-w-0 flex-col tablet:hidden">
            <p className="truncate type-title-l text-primary">
              You vs. {move.opponent.name}
            </p>
            <p className="truncate type-body-s text-secondary">
              {name} · {index + 1} of {moves.length}
            </p>
          </div>
        </div>
      }
      above={
        <div className="hidden tablet:block">
          <PlayerRow
            name={move.opponent.name}
            rating={move.opponent.rating}
            side={move.side === "white" ? "black" : "white"}
          />
        </div>
      }
      board={
        // Another game is another board. It fades in, so its pieces don't
        // slide across from the last one.
        <div
          key={move.id}
          className="transition-opacity motion-panel starting:opacity-0"
        >
          <Board
            {...board}
            orientation={move.side}
            onMove={(tried) => void tryMove(tried)}
          />
        </div>
      }
      below={
        <div className="hidden tablet:block">
          <PlayerRow name="You" rating={move.you.rating} side={move.side} />
        </div>
      }
      panel={
        // Clear of the header and the opponent's row, so it starts where the
        // board does.
        <div className="desktop:pt-76">
          <div className="flex flex-col gap-20 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:mt-40 desktop:gap-28 desktop:p-28">
            <div className="flex flex-col gap-12">
              {/* The step bar says the same aloud. Phones have it on top. */}
              <div
                aria-hidden
                className="hidden items-center justify-between gap-8 tablet:flex"
              >
                <p className="type-title-m text-primary">{name}</p>
                <p className="type-body-s text-secondary">
                  {index + 1} of {moves.length}
                </p>
              </div>
              <StepBar
                label={name}
                steps={attempts.map(({ phase }, i) =>
                  phase === "found" || phase === "shown"
                    ? "done"
                    : i === index
                      ? "current"
                      : "waiting"
                )}
              />
            </div>
            <Task practice={practice} />
          </div>
        </div>
      }
    />
  );
}

function Task({ practice }: { practice: ReturnType<typeof usePractice> }) {
  const { move, attempt } = practice;
  const { first, second, badge } = describeTask(move, attempt);
  const words = useRef<HTMLDivElement>(null);

  // The pressed button is gone by now. Without this the keyboard starts over
  // at the top of the page.
  useEffect(() => {
    if (document.activeElement === document.body) {
      words.current?.focus({ preventScroll: true });
    }
  }, [attempt.phase, move.id]);

  return (
    <div className="flex flex-col gap-24">
      <div
        ref={words}
        role="status"
        tabIndex={-1}
        className="flex min-h-80 flex-col justify-end outline-none desktop:justify-start"
      >
        <div
          key={`${move.id} ${first} ${second}`}
          className="flex flex-col items-start gap-16 transition-opacity motion-panel starting:opacity-0"
        >
          {badge && <ClassificationBadge quality={badge} size="chip" />}
          <Headline first={first} second={second} size="popup" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-8 desktop:flex">
        <Actions practice={practice} />
      </div>
    </div>
  );
}

function Actions({ practice }: { practice: ReturnType<typeof usePractice> }) {
  const { attempt, isLast, show, showHint, skip, tryAgain, next } = practice;
  switch (attempt.phase) {
    case "ask":
      return (
        <>
          {attempt.hint ? (
            <Button key="show" label="Show the move" onClick={show} />
          ) : (
            <Button key="hint" label="Show a hint" onClick={showHint} />
          )}
          <Button
            key="skip"
            label="Skip"
            variant="ghost"
            trailingIcon="arrow-right"
            onClick={skip}
          />
        </>
      );
    case "thinking":
      return (
        <>
          <Button key="show" label="Show the move" onClick={show} />
          <Button
            key="skip"
            label="Skip"
            variant="ghost"
            trailingIcon="arrow-right"
            onClick={skip}
          />
        </>
      );
    case "wrong":
      return (
        <>
          <Button
            key="again"
            label="Try again"
            variant="primary"
            onClick={tryAgain}
          />
          <Button
            key="show"
            label="Show the move"
            variant="ghost"
            onClick={show}
          />
        </>
      );
    default:
      return (
        <Button
          key="next"
          label={isLast ? "Finish" : "Next move"}
          variant="primary"
          onClick={next}
        />
      );
  }
}

const describeBoard = (
  move: PracticeMove,
  attempt: Attempt
): Omit<BoardProps, "orientation" | "onMove"> => {
  const at = (fen: string) => ({ fen, check: findCheck(fen) });

  if (attempt.phase === "thinking") {
    const chess = new Chess(move.fen);
    chess.move(attempt.uci);
    return {
      ...at(chess.fen()),
      label: "Board after the move you tried",
      lastMove: squaresOf(attempt.uci),
    };
  }
  if ("answer" in attempt) {
    const { fen, san, uci, arrows } = attempt.answer;
    return {
      ...at(fen),
      label: `Board after ${san}`,
      lastMove: squaresOf(uci),
      arrows,
    };
  }
  const squares =
    attempt.phase === "ask" && attempt.hint ? hintFor(move).squares : [];
  return {
    ...at(move.fen),
    label: `Board before ${move.played.san}. Find a better move for ${
      move.side === "white" ? "White" : "Black"
    }`,
    lastMove: move.before,
    legalMoves: move.legalMoves,
    rings: squares.map((square) => ({ square, kind: "hint" })),
  };
};

const findCheck = (fen: string) => {
  const chess = new Chess(fen);
  return chess.inCheck()
    ? chess.findPiece({ type: "k", color: chess.turn() })[0]
    : undefined;
};
