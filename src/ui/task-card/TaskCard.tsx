import { Button } from "../button/Button";
import { CountUp } from "../lib/CountUp";

export interface TaskCardProps {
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
export function TaskCard({ count, fact, advice, practise }: TaskCardProps) {
  return (
    <section className="flex h-full flex-col gap-20 rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 tablet:p-24">
      <p className="flex min-h-52 items-center gap-16 type-body-m">
        <span className="type-numeral-m">
          <CountUp value={count} />
        </span>{" "}
        <span className="min-w-0 flex-1">{fact}</span>
      </p>
      <div className="flex flex-1 flex-col items-start justify-between gap-16">
        <h3 className="type-title-l">{advice}</h3>
        <Button
          label={practise.label}
          trailingIcon="arrow-right"
          href={practise.href}
        />
      </div>
    </section>
  );
}
