import { getLevel } from "@/lib/play";
import type { EndgamePosition } from "@/lib/endgames";

/** Who the player is tested against, and why this one. */
export function OpponentCard({
  opponent: { level, why },
  brief = false,
}: Pick<EndgamePosition, "opponent"> & { brief?: boolean }) {
  const { name, rating } = getLevel(level);
  return (
    <section className="flex shrink-0 flex-col gap-12 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
      <div className="flex items-center justify-between gap-16">
        <div className="flex flex-col gap-4">
          <p className="type-label-s text-secondary">
            {brief ? "You play against" : "In the test, you play against"}
          </p>
          <h2 className="type-title-l text-primary">{name}</h2>
        </div>
        <span className="type-numeral-l text-primary">{rating}</span>
      </div>
      {!brief && <p className="type-body-m text-secondary">{why}</p>}
    </section>
  );
}
