import type { Side } from "@/core";
import { BoardArrows } from "../board/BoardArrows";
import type { Square } from "../board/position";
import { Button } from "../button/Button";
import { IconButton } from "../icon-button/IconButton";
import { MiniBoard } from "../mini-board/MiniBoard";

export interface MistakeCardProps {
  /** The set it belongs to: "You were ahead". */
  title: string;
  /** Where it is in the set, counted from 1. */
  number: number;
  of: number;
  /** How many there are in all, when only some were picked. */
  pickedFrom?: number;
  /** The board after the mistake, from the player's side. */
  fen: string;
  side: Side;
  /** The move that was played, marked on the board. */
  played?: { from: Square; to: Square };
  /** How the opponent can use it. */
  threat?: { from: Square; to: Square; takes: boolean };
  /** "Qc6+ lost your queen to the knight." */
  text: string;
  /** "Move 16 against Anna" */
  source: string;
  /** "Practise these 20" */
  practise: { label: string; href: string };
  gameHref: string;
  onPrevious: () => void;
  onNext: () => void;
}

/** One mistake out of a set, on the black card, with a way to practise them. */
export function MistakeCard({
  title,
  number,
  of,
  pickedFrom,
  fen,
  side,
  played,
  threat,
  text,
  source,
  practise,
  gameHref,
  onPrevious,
  onNext,
}: MistakeCardProps) {
  return (
    <section
      aria-label={title}
      className="set-card flex h-full flex-col gap-16 rounded-2xl bg-ink p-20 text-on-ink shadow-elevation-1 tablet:p-24 tablet:max-desktop:grid tablet:max-desktop:grid-cols-2 tablet:max-desktop:gap-x-24"
    >
      <header className="flex min-h-40 items-center gap-8 tablet:max-desktop:col-start-2">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="type-title-m">{title}</h2>
          <p className="type-body-s text-on-ink-muted">
            {of > 1 ? `${number} of ${of}` : "Just one"}
            {pickedFrom && `, picked from ${pickedFrom}`}
          </p>
        </div>
        {of > 1 && (
          <>
            <IconButton
              icon="chevron-left"
              label="Previous"
              variant="secondary"
              size="small"
              disabled={number === 1}
              onClick={onPrevious}
            />
            <IconButton
              icon="chevron-right"
              label="Next"
              variant="secondary"
              size="small"
              disabled={number === of}
              onClick={onNext}
            />
          </>
        )}
      </header>
      <div className="relative tablet:max-desktop:col-start-1 tablet:max-desktop:row-span-3 tablet:max-desktop:row-start-1">
        <MiniBoard
          fen={fen}
          orientation={side}
          lastMove={played}
          inDanger={threat?.takes ? threat.to : undefined}
        />
        {threat && (
          <BoardArrows
            arrows={[{ from: threat.from, to: threat.to, kind: "threat" }]}
            orientation={side}
          />
        )}
      </div>
      <div
        aria-live="polite"
        className="flex set-card-words flex-col gap-4 tablet:max-desktop:col-start-2"
      >
        <p className="type-h4">{text}</p>
        <p className="type-body-s text-on-ink-muted">{source}</p>
      </div>
      <div className="mt-auto set-card-actions flex flex-wrap gap-8 tablet:max-desktop:col-start-2">
        <Button
          label={practise.label}
          variant="primary"
          trailingIcon="arrow-right"
          href={practise.href}
        />
        <Button label="See the game" href={gameHref} />
      </div>
    </section>
  );
}
