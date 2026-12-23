import { Tag, type TagProps } from "../tag/Tag";
import { Tooltip } from "../tooltip/Tooltip";

export interface GameStage {
  id: string;
  /** "Opening", "Middlegame" or "Endgame". */
  title: string;
  /** The opening's own name. It joins the title: "Opening: Italian Game". */
  name?: string;
  /** "Moves 1–10", on hover. Missing when the game never got here. */
  moves?: string;
  /** How well the player played it. */
  verdict?: "perfect" | "well" | "slips" | "costly";
  /** How it went, in one to three sentences. */
  text: string;
}

export interface GameStagesProps {
  stages: GameStage[];
}

const VERDICT: Record<
  NonNullable<GameStage["verdict"]>,
  Pick<TagProps, "label" | "tone">
> = {
  perfect: { label: "Perfect", tone: "lime" },
  well: { label: "Played well", tone: "green" },
  slips: { label: "Some slips", tone: "amber" },
  costly: { label: "Costly", tone: "coral" },
};

/** How one game went in its opening, middlegame and endgame. Only to read. */
export function GameStages({ stages }: GameStagesProps) {
  return (
    <section className="flex flex-col gap-8">
      <h3 className="type-title-m text-primary">Stage by stage</h3>
      <ul className="flex flex-col gap-8">
        {stages.map(({ id, ...stage }) => (
          <li key={id}>
            <GameStageCard {...stage} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One stage on its own, beside the moves that belong to it. */
export function GameStageCard({
  title,
  name,
  moves,
  verdict,
  text,
}: Omit<GameStage, "id">) {
  // One colon is enough: "Opening: Sicilian Defense, Najdorf Variation".
  const heading = (
    <span className="cursor-default">
      {name ? `${title}: ${name.replaceAll(": ", ", ")}` : title}
      {moves && <span className="sr-only">, {moves}</span>}
    </span>
  );
  return (
    <div className="flex flex-col gap-4 rounded-md bg-inset px-12 py-12">
      <div className="flex min-h-24 items-start gap-8">
        <p className="min-w-0 flex-1 type-label-m text-primary">
          {moves ? <Tooltip label={moves}>{heading}</Tooltip> : heading}
        </p>
        {verdict && <Tag {...VERDICT[verdict]} />}
      </div>
      <p className="type-body-s text-secondary">{text}</p>
    </div>
  );
}
