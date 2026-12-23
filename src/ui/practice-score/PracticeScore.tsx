import { CountUp } from "../lib/CountUp";
import { cx } from "../lib/cx";

export interface PracticeScoreProps {
  firstTry: number;
  laterTry: number;
  /** Shown or skipped. */
  notFound: number;
}

const PARTS = [
  { key: "firstTry", label: "First try", fill: "bg-signal" },
  { key: "laterTry", label: "Later try", fill: "bg-signal-subtle" },
  { key: "notFound", label: "Not found yet", fill: "bg-inset-strong" },
] as const;

/** How a longer practice went, one square for each move. */
export function PracticeScore(props: PracticeScoreProps) {
  return (
    <ul className="grid gap-16 rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 tablet:grid-cols-3 tablet:gap-24 tablet:p-24">
      {PARTS.map(({ key, label, fill }) => (
        <li key={key} className="flex flex-col gap-12">
          <p className="flex items-center gap-12">
            <span className="type-numeral-m">
              <CountUp value={props[key]} />
            </span>
            <span className="type-body-m">{label}</span>
          </p>
          <div aria-hidden className="flex flex-wrap gap-4 empty:hidden">
            {Array.from({ length: props[key] }, (_, index) => (
              <span key={index} className={cx("size-16 rounded-sm", fill)} />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
