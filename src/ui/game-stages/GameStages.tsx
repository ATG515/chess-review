import { Icon } from "../icon/Icon";
import { Tag, type TagProps } from "../tag/Tag";

export interface GameStage {
  id: string;
  /** "Opening", "Middlegame" or "Endgame". */
  title: string;
  /** The opening's own name. */
  name?: string;
  /** "Moves 1–10". Missing when the game never got here. */
  moves?: string;
  /** How well the player played it. */
  verdict?: "perfect" | "well" | "slips" | "costly";
  /** How it went, in one to three sentences. */
  text: string;
  /** Goes to the move that mattered most in it. */
  onOpen?: () => void;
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

/** How one game went in its opening, middlegame and endgame. */
export function GameStages({ stages }: GameStagesProps) {
  return (
    <section className="flex flex-col gap-8">
      <h3 className="type-title-m text-primary">Stage by stage</h3>
      <ul className="flex flex-col gap-8">
        {stages.map(({ id, onOpen, ...stage }) => (
          <li key={id}>
            {onOpen ? (
              <button
                type="button"
                onClick={onOpen}
                className="flex w-full cursor-pointer items-center gap-12 rounded-md bg-inset px-12 py-12 text-left focus-ring wash"
              >
                <StageText {...stage} />
                <Icon name="chevron-right" size={16} />
              </button>
            ) : (
              <div className="flex rounded-md bg-inset px-12 py-12">
                <StageText {...stage} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StageText({
  title,
  name,
  moves,
  verdict,
  text,
}: Omit<GameStage, "id" | "onOpen">) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-4">
      <span className="flex min-h-24 flex-wrap items-center gap-8">
        <span className="type-label-m text-primary">{title}</span>
        {moves && <span className="type-caption text-secondary">{moves}</span>}
        {verdict && (
          <span className="ml-auto flex">
            <Tag {...VERDICT[verdict]} />
          </span>
        )}
      </span>
      {name && <span className="type-title-m text-primary">{name}</span>}
      <span className="type-body-s text-secondary">{text}</span>
    </span>
  );
}
