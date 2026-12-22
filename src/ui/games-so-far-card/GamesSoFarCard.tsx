import { InkAction, type InkActionProps } from "../lib/InkAction";
import { ResultMark } from "../lib/ResultMark";

export interface GamesSoFarCardProps {
  /** "Play 7 more rapid games to see your patterns." */
  headline: string;
  games: number;
  needed: number;
  /** Left out when there is no game yet. */
  action?: InkActionProps;
}

/** One circle for each game needed, filled for each one played. */
export function GamesSoFarCard({
  headline,
  games,
  needed,
  action,
}: GamesSoFarCardProps) {
  return (
    <section className="flex h-full flex-col justify-between gap-20 rounded-2xl bg-ink p-20 text-on-ink desktop:p-32">
      <h2 className="max-w-dialog type-h2">{headline}</h2>
      <div className="flex justify-between desktop:justify-start desktop:gap-12">
        {Array.from({ length: needed }, (_, index) => (
          <ResultMark
            key={index}
            mark={index < games ? "win" : "none"}
            size="size-24 desktop:size-36"
            pixels={36}
          />
        ))}
      </div>
      {action && (
        <div>
          <InkAction {...action} />
        </div>
      )}
    </section>
  );
}
