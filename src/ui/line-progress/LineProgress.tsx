import { cx } from "../lib/cx";

/** How many of the branches of a line. */
type Amount = "none" | "some" | "all";

export interface LineState {
  /** Gone through on the board. The learnt ones are among them. */
  seen: Amount;
  /** Also passed in practice. */
  learnt: Amount;
}

export interface LineProgressProps {
  /** One for each line of the opening. */
  lines: LineState[];
  /** Says under the bar how many there are of each. */
  detailed?: boolean;
}

/** Best first. A line belongs to the first kind that fits. */
const KINDS: { name: string; fits: (line: LineState) => boolean }[] = [
  { name: "learnt", fits: ({ learnt }) => learnt === "all" },
  { name: "partly learnt", fits: ({ learnt }) => learnt === "some" },
  { name: "seen", fits: ({ seen }) => seen === "all" },
  { name: "partly seen", fits: ({ seen }) => seen === "some" },
  { name: "new", fits: () => true },
];

const kindOf = (line: LineState) => KINDS.findIndex(({ fits }) => fits(line));

const WIDTH: Record<Amount, string> = {
  none: "w-0",
  some: "w-1/2",
  all: "w-full",
};

/** The learnt part lies over the seen part. */
function Fill({ seen, learnt }: LineState) {
  return (
    <>
      <span
        className={cx(
          "absolute inset-y-0 left-0 bg-signal transition-all motion-panel",
          WIDTH[seen]
        )}
      />
      <span
        className={cx(
          "absolute inset-y-0 left-0 bg-status-success transition-all motion-panel",
          WIDTH[learnt]
        )}
      />
    </>
  );
}

/** How far the player is with the lines of an opening, one part per line. */
export function LineProgress({ lines, detailed = false }: LineProgressProps) {
  const sorted = [...lines].sort((a, b) => kindOf(a) - kindOf(b));
  const counts = KINDS.map(({ name }, kind) => {
    const same = sorted.filter((line) => kindOf(line) === kind);
    return { name, count: same.length, example: same[0] };
  }).filter(({ count }) => count > 0);
  return (
    <span className="flex w-full flex-col gap-12">
      <span
        role="img"
        aria-label={`Lines: ${counts
          .map(({ name, count }) => `${count} ${name}`)
          .join(", ")}`}
        className="flex w-full gap-8"
      >
        {sorted.map((line, index) => (
          <span
            key={index}
            className="relative h-6 flex-1 overflow-hidden rounded-round bg-border-default"
          >
            <Fill {...line} />
          </span>
        ))}
      </span>
      {detailed && (
        <span className="flex flex-wrap gap-x-16 gap-y-4 type-label-s text-secondary">
          {counts.map(({ name, count, example }) => (
            <span key={name} className="flex items-center gap-6">
              <span
                aria-hidden
                className="relative size-8 shrink-0 overflow-hidden rounded-round bg-border-default"
              >
                <Fill {...example} />
              </span>
              {count} {name}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
