import { Button, PracticeResult, PracticeScore, ScreenTitle } from "@/ui";
import { useFrame } from "../frame";
import { describeDone, FEW, outcomeOf } from "./describePractice";
import { type PracticeMove, squaresOf } from "./practiceMove";
import type { Attempt } from "./usePractice";

export interface PracticeDoneProps {
  moves: PracticeMove[];
  attempts: Attempt[];
  back: { label: string; href: string };
  /** Starts another round with these moves. */
  onRestart: (moves: PracticeMove[]) => void;
}

export function PracticeDone({
  moves,
  attempts,
  back,
  onRestart,
}: PracticeDoneProps) {
  useFrame({ title: "Practice done", collapsed: false, tabBar: true });
  const isLong = moves.length > FEW;
  const missed = moves.filter((_, i) => attempts[i].phase !== "found");
  const tries = attempts.map(outcomeOf);
  const firstTry = tries.filter((outcome) => outcome === "first-try").length;

  // After a long practice, what is left to find is the next step.
  const retry =
    isLong && missed.length
      ? {
          label:
            missed.length === moves.length
              ? "Practise again"
              : `Practise the last ${missed.length === 1 ? "one" : missed.length}`,
          variant: "primary" as const,
          onClick: () => onRestart(missed),
        }
      : { label: "Practise again", onClick: () => onRestart(moves) };
  const leave = {
    ...back,
    variant: retry.variant ? ("secondary" as const) : ("primary" as const),
  };
  const actions = retry.variant ? [leave, retry] : [retry, leave];

  return (
    <div className="flex flex-col gap-12 transition-opacity motion-panel tablet:gap-24 starting:opacity-0">
      <header className="flex flex-wrap items-center justify-between gap-16 px-4 tablet:px-0">
        <ScreenTitle {...describeDone(attempts)} size="large" />
        <div className="hidden gap-8 tablet:flex">
          {actions.map((action) => (
            <Button key={action.label} {...action} />
          ))}
        </div>
      </header>
      {isLong && (
        <PracticeScore
          firstTry={firstTry}
          laterTry={moves.length - missed.length - firstTry}
          notFound={missed.length}
        />
      )}
      {isLong && missed.length > 0 && (
        <h2 className="px-4 pt-4 type-h3 text-primary tablet:px-0">
          Try these again
        </h2>
      )}
      <ul className="grid gap-16 tablet:grid-cols-3">
        {(isLong ? missed : moves).map((move) => {
          const { best } = move;
          return (
            <li key={move.id}>
              <PracticeResult
                fen={isLong ? move.fen : best.fen}
                side={move.side}
                opponent={move.opponent.name}
                playedMove={move.played.san}
                best={
                  isLong
                    ? undefined
                    : { move: best.san, ...squaresOf(best.uci) }
                }
                outcome={tries[moves.indexOf(move)]}
              />
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-8 tablet:hidden">
        {[...actions].reverse().map((action) => (
          <Button key={action.label} {...action} size="large" fullWidth />
        ))}
      </div>
    </div>
  );
}
