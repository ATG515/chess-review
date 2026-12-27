import { cx } from "../lib/cx";
import { StepBar } from "../step-bar/StepBar";

export interface LineProgressProps {
  /** All the lines of the opening. */
  lines: number;
  /** Gone through on the board. The learnt ones are among them. */
  seen: number;
  /** Also passed in practice. */
  learnt: number;
  /** Says under the bar how many there are of each. */
  detailed?: boolean;
}

/** How far the player is with the lines of an opening, one part per line. */
export function LineProgress({
  lines,
  seen,
  learnt,
  detailed = false,
}: LineProgressProps) {
  const counts = [
    { name: "learnt", count: learnt, dot: "bg-signal" },
    { name: "seen", count: seen - learnt, dot: "bg-signal opacity-40" },
    { name: "new", count: lines - seen },
  ];
  return (
    <span className="flex w-full flex-col gap-12">
      <StepBar
        label="Lines learnt"
        steps={Array.from({ length: lines }, (_, index) =>
          index < learnt ? "done" : index < seen ? "started" : "waiting"
        )}
      />
      {detailed && (
        <span className="flex flex-wrap gap-x-16 gap-y-4 type-label-s text-secondary">
          {counts
            .filter(({ count }) => count > 0)
            .map(({ name, count, dot }) => (
              <span key={name} className="flex items-center gap-6">
                <span
                  aria-hidden
                  className="size-8 shrink-0 overflow-hidden rounded-round bg-border-default"
                >
                  <span className={cx("block size-full", dot)} />
                </span>
                {count} {name}
              </span>
            ))}
        </span>
      )}
    </span>
  );
}
