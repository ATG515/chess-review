import { type Mark, ResultMark } from "../lib/ResultMark";

export interface PlayerFormProps {
  won: number;
  drawn: number;
  lost: number;
  /** The last ten results, oldest first. */
  recent: Exclude<Mark, "none">[];
  /** Shown first when given: the rating and what it is for. */
  rating?: { value: number; label: string };
}

/** Draws are named only when there are some. */
export function PlayerForm({
  won,
  drawn,
  lost,
  recent,
  rating,
}: PlayerFormProps) {
  const record = [
    `${won} won`,
    ...(drawn ? [`${drawn} drawn`] : []),
    `${lost} lost`,
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-20 gap-y-8 type-caption text-secondary">
      {rating && (
        <span className="flex items-center gap-8">
          <span className="type-numeral-s text-primary">{rating.value}</span>
          {rating.label}
        </span>
      )}
      <span>{record.join(" · ")}</span>
      {recent.length > 0 && (
        <span className="flex gap-4">
          {recent.slice(-10).map((mark, index) => (
            <ResultMark key={index} mark={mark} size="size-8" pixels={8} />
          ))}
        </span>
      )}
    </div>
  );
}
