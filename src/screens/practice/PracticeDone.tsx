import { routes } from "@/config/routes";
import { Button, PracticeResult, ScreenTitle } from "@/ui";
import { useFrame } from "../frame";
import { describeDone, outcomeOf } from "./describePractice";
import { type PracticeMove, squaresOf } from "./practiceMove";
import type { Attempt } from "./usePractice";

export interface PracticeDoneProps {
  moves: PracticeMove[];
  attempts: Attempt[];
  onRestart: () => void;
}

export function PracticeDone({
  moves,
  attempts,
  onRestart,
}: PracticeDoneProps) {
  useFrame({ title: "Practice done", collapsed: false, tabBar: true });
  const words = describeDone(attempts);

  return (
    <div className="flex flex-col gap-12 transition-opacity motion-panel tablet:gap-24 starting:opacity-0">
      <header className="flex flex-wrap items-center justify-between gap-16 px-4 tablet:px-0">
        <ScreenTitle {...words} size="large" />
        <div className="hidden gap-8 tablet:flex">
          <Button label="Practise again" onClick={onRestart} />
          <Button label="Back to Home" variant="primary" href={routes.home} />
        </div>
      </header>
      <ul className="grid gap-16 tablet:grid-cols-3">
        {moves.map((move, index) => {
          const { from, to } = squaresOf(move.best.uci);
          return (
            <li key={move.id}>
              <PracticeResult
                fen={move.best.fen}
                side={move.side}
                opponent={move.opponent.name}
                playedMove={move.played.san}
                bestMove={move.best.san}
                bestFrom={from}
                bestTo={to}
                outcome={outcomeOf(attempts[index])}
              />
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-8 tablet:hidden">
        <Button
          label="Back to Home"
          variant="primary"
          size="large"
          fullWidth
          href={routes.home}
        />
        <Button
          label="Practise again"
          size="large"
          fullWidth
          onClick={onRestart}
        />
      </div>
    </div>
  );
}
