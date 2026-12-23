import type { Side } from "@/core";
import type { Square } from "../board/position";
import { Button } from "../button/Button";
import { Headline } from "../headline/Headline";
import { Icon } from "../icon/Icon";
import { MiniBoard } from "../mini-board/MiniBoard";

export interface AllClearCardProps {
  /** What is open: "Scandinavian". */
  title: string;
  /** How much it holds: "4 games". */
  note: string;
  /** Adds the lime check. Leave it off when there is just nothing to show. */
  isGood: boolean;
  /** The position it is about, from the player's side. */
  board?: { fen: string; side: Side; played?: { from: Square; to: Square } };
  /** "You were ahead", then "after move 10." in the italic accent. */
  headline: { first: string; second: string };
  /** One line below it. */
  text: string;
  /** Goes to something that can be practised. */
  next?: { label: string; onSelect: () => void };
  gameHref?: string;
}

/** The black card when there is no mistake to show: good news, and a way on. */
export function AllClearCard({
  title,
  note,
  isGood,
  board,
  headline,
  text,
  next,
  gameHref,
}: AllClearCardProps) {
  return (
    <section
      aria-label={title}
      className="flex h-full flex-col gap-16 rounded-2xl bg-ink p-20 text-on-ink shadow-elevation-1 tablet:p-24 tablet:max-desktop:grid tablet:max-desktop:grid-cols-2 tablet:max-desktop:gap-x-24"
    >
      <header className="flex min-h-40 items-center gap-8 tablet:max-desktop:col-start-2">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="type-title-m">{title}</h2>
          <p className="type-body-s text-on-ink-muted">{note}</p>
        </div>
        {isGood && (
          <span className="grid size-control-sm shrink-0 place-items-center rounded-round bg-signal text-on-signal">
            <Icon name="check" size={18} />
          </span>
        )}
      </header>
      {board && (
        <div className="tablet:max-desktop:col-start-1 tablet:max-desktop:row-span-3 tablet:max-desktop:row-start-1">
          <MiniBoard
            fen={board.fen}
            orientation={board.side}
            lastMove={board.played}
          />
        </div>
      )}
      <div
        aria-live="polite"
        className="flex flex-col gap-8 tablet:max-desktop:col-start-2"
      >
        <Headline
          size="panel"
          on="ink"
          first={headline.first}
          second={headline.second}
        />
        <p className="type-body-s text-on-ink-muted">{text}</p>
      </div>
      {(next ?? gameHref) && (
        <div className="mt-auto flex flex-wrap gap-8 tablet:max-desktop:col-start-2">
          {next && (
            <Button
              label={next.label}
              variant="primary"
              trailingIcon="arrow-right"
              onClick={next.onSelect}
            />
          )}
          {gameHref && <Button label="See the game" href={gameHref} />}
        </div>
      )}
    </section>
  );
}
