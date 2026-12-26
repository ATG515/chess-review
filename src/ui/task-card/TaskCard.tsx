import { Button } from "../button/Button";
import { CardFrame } from "../lib/CardFrame";

export interface TaskCardProps {
  /** What went wrong, in a few words: "Moved into attack". */
  title: string;
  /** Everything counted, also when only a few are practised. */
  count: number;
  /** Goes on from the count: "of their 11 blunders went past you." */
  fact: string;
  /** What to do about it at the board, in one sentence. */
  advice: string;
  /** Always practice: "Practise 10 of them". */
  practise: { label: string; href: string };
}

/** One thing to work on, with the moves to practise it on. */
export function TaskCard({
  title,
  count,
  fact,
  advice,
  practise,
}: TaskCardProps) {
  return (
    <CardFrame title={title} count={count} caption={fact}>
      <div className="flex flex-1 flex-col items-start justify-between gap-16">
        <p className="type-body-m">{advice}</p>
        <Button
          label={practise.label}
          trailingIcon="arrow-right"
          href={practise.href}
        />
      </div>
    </CardFrame>
  );
}
