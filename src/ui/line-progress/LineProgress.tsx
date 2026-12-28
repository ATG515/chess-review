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

/** As wide as the share of the branches. The learnt part covers the seen one. */
function Fill({ branches, seen, learnt }: LineState) {
  const widthOf = (count: number) => ({
    width: `${Math.min(100, (100 * count) / branches)}%`,
  });
  return (
    <>
      <span
        className="absolute inset-y-0 left-0 bg-signal transition-all motion-panel"
        style={widthOf(seen)}
      />
      <span
        className="absolute inset-y-0 left-0 bg-status-success transition-all motion-panel"
        style={widthOf(learnt)}
      />
    </>
  );
}

/** How far the player is with the lines of an opening, one part per line. */
export function LineProgress({ lines, detailed = false }: LineProgressProps) {
  const sorted = [...lines].sort(
    (a, b) =>
      kindOf(a) - kindOf(b) ||
      b.learnt / b.branches - a.learnt / a.branches ||
      b.seen / b.branches - a.seen / a.branches
  );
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
