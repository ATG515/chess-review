import type { ReactNode } from "react";
import { Button, IconButton } from "@/ui";
import { GameStatus } from "./GameStatus";

/** The game’s panel beside the board, exactly as tall as the board’s column. */
export function GamePanel({
  status,
  thinking,
  notice,
  result,
  moves,
  actions,
}: {
  status: string;
  thinking: boolean;
  /** Something to deal with before the game can go on. */
  notice?: ReactNode;
  /** Takes the title's place once the game is over. */
  result?: ReactNode;
  moves: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="relative h-full">
      <section
        aria-label="Game"
        className="absolute inset-0 flex flex-col overflow-hidden rounded-xl bg-surface shadow-elevation-1"
      >
        {result ? (
          <div className="p-12 appear">{result}</div>
        ) : (
          <div className="flex flex-col gap-12 px-24 py-20">
            <GameStatus text={status} thinking={thinking} size="panel" />
            {notice}
          </div>
        )}
        <div className="min-h-0 flex-1 border-b border-subtle">{moves}</div>
        <div className="px-16 py-12">{actions}</div>
      </section>
    </div>
  );
}

/** Under the moves once the game is over. */
export function AfterGame({
  onChangeLevel,
  onFlip,
}: {
  onChangeLevel: () => void;
  onFlip: () => void;
}) {
  return (
    <div className="flex items-center justify-between appear">
      <Button label="Change level" onClick={onChangeLevel} />
      <IconButton
        icon="flip"
        label="Flip board"
        shortcut="F"
        onClick={onFlip}
      />
    </div>
  );
}

/** The engine stopped answering. */
export function ComputerStopped({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-12 appear">
      <p role="alert" className="flex-1 type-body-m text-secondary">
        The computer didn’t answer. Your game is safe.
      </p>
      <Button variant="primary" label="Try again" onClick={onRetry} />
    </div>
  );
}
