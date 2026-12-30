import { FillBar } from "../lib/FillBar";

export interface LineState {
  /** How many the line has. The other two count some of these. */
  branches: number;
  /** Gone through on the board. The learnt ones are among them. */
  seen: number;
  /** Also passed in practice. */
  learnt: number;
}

export interface LineProgressProps {
  /** One for each line of the opening. */
  lines: LineState[];
  /** Says under the bar how many there are of each. */
  detailed?: boolean;
}

/** Best first. A line belongs to the first kind that fits. */
const KINDS: {
  name: string;
  fits: (line: LineState) => boolean;
  /** How the dot beside the count is filled. */
  dot: LineState;
}[] = [
  {
    name: "learnt",
    fits: ({ learnt, branches }) => learnt >= branches,
    dot: { branches: 1, seen: 1, learnt: 1 },
  },
  {
    name: "partly learnt",
    fits: ({ learnt }) => learnt > 0,
    dot: { branches: 2, seen: 0, learnt: 1 },
  },
  {
    name: "seen",
    fits: ({ seen, branches }) => seen >= branches,
    dot: { branches: 1, seen: 1, learnt: 0 },
  },
  {
    name: "partly seen",
    fits: ({ seen }) => seen > 0,
    dot: { branches: 2, seen: 1, learnt: 0 },
  },
  {
    name: "new",
    fits: () => true,
    dot: { branches: 1, seen: 0, learnt: 0 },
  },
];

const kindOf = (line: LineState) => KINDS.findIndex(({ fits }) => fits(line));

/** The dot beside a count. The learnt part covers the seen one. */
function Fill({ branches, seen, learnt }: LineState) {
  const widthOf = (count: number) => ({
    width: `${Math.min(100, (100 * count) / branches)}%`,
  });
  return (
    <>
      <span
        className="absolute inset-y-0 left-0 bg-signal"
        style={widthOf(seen)}
      />
      <span
        className="absolute inset-y-0 left-0 bg-status-success"
        style={widthOf(learnt)}
      />
    </>
  );
}

/** The average over the lines, so a line counts the same however long it is. */
const shareOf = (lines: LineState[], part: (line: LineState) => number) =>
  lines.reduce(
    (sum, line) => sum + Math.min(1, part(line) / line.branches),
    0
  ) / (lines.length || 1);

/** How far the player is with the lines of an opening. */
export function LineProgress({ lines, detailed = false }: LineProgressProps) {
  const counts = KINDS.map(({ name, dot }, kind) => ({
    name,
    dot,
    count: lines.filter((line) => kindOf(line) === kind).length,
  })).filter(({ count }) => count > 0);
  return (
    <span className="flex w-full flex-col gap-12">
      <span
        role="img"
        aria-label={`Lines: ${counts
          .map(({ name, count }) => `${count} ${name}`)
          .join(", ")}`}
      >
        <FillBar
          fills={[
            {
              share: shareOf(lines, ({ seen, learnt }) =>
                Math.max(seen, learnt)
              ),
              className: "bg-signal",
            },
            {
              share: shareOf(lines, ({ learnt }) => learnt),
              className: "bg-status-success",
            },
          ]}
        />
      </span>
      {detailed && (
        <span className="flex flex-wrap gap-x-16 gap-y-4 type-label-s text-secondary">
          {counts.map(({ name, count, dot }) => (
            <span key={name} className="flex items-center gap-6">
              <span
                aria-hidden
                className="relative size-8 shrink-0 overflow-hidden rounded-round bg-border-default"
              >
                <Fill {...dot} />
              </span>
              {count} {name}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
