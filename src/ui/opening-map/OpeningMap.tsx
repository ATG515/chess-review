import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface OpeningMapNode {
  id: string;
  /** Both counted from 0. */
  column: number;
  row: number;
  /** With its number: "3…Bc5". Left out for a note about moves not shown. */
  label?: string;
  /** What it does, in two or three words: "Active, eyes f2". */
  note: string;
  /** How often it is played, 0 to 100. */
  share?: number;
  /** How thick the line that leads to it is, 0 to 100. */
  weight?: number;
  /** "seen" isn't learnt yet. "fading" was learnt, and is due for practice. */
  state: "seen" | "learnt" | "fading" | "new" | "current";
  /** How many of the branches through it are seen, if not all: "1 of 3". */
  part?: string;
  /** The move before it on the map. */
  from?: string;
}

export interface OpeningMapProps {
  /** Above each column: "Black’s 3rd move", "You". */
  columns: string[];
  nodes: OpeningMapNode[];
  /** Left out for a map that is only for looking at. */
  onSelect?: (id: string) => void;
}

const BOX = { width: 160, height: 50 };
const GAP = 34;
const STEP = 58;
const HEAD = 28;

const placeOf = ({ column, row }: OpeningMapNode) => ({
  left: column * (BOX.width + GAP),
  top: row * STEP + HEAD,
});

const NODE = {
  current: "bg-signal text-on-signal",
  seen: "bg-inset-strong",
  learnt: "bg-signal-subtle",
  fading: "bg-status-warning-bg",
  new: "bg-inset",
};

const MARK: Partial<
  Record<
    OpeningMapNode["state"],
    { icon: IconName; color: string; said: string }
  >
> = {
  seen: { icon: "eye", color: "text-secondary", said: "Seen" },
  learnt: { icon: "check", color: "text-status-success", said: "Learnt" },
  fading: {
    icon: "history",
    color: "text-status-warning",
    said: "Due for practice",
  },
};

const curve = (from: OpeningMapNode, to: OpeningMapNode) => {
  const start = placeOf(from);
  const end = placeOf(to);
  const x1 = start.left + BOX.width;
  const y1 = start.top + BOX.height / 2;
  const y2 = end.top + BOX.height / 2;
  const middle = (x1 + end.left) / 2;
  return `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${end.left} ${y2}`;
};

/** Every line of an opening at once. Thicker lines come up more often. */
export function OpeningMap({ columns, nodes, onSelect }: OpeningMapProps) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const rows = Math.max(0, ...nodes.map(({ row }) => row)) + 1;
  // Coloured lines lie on top of the others.
  const lines = nodes
    .filter(({ from }) => from !== undefined && byId.has(from))
    .sort((a, b) => Number(a.state !== "new") - Number(b.state !== "new"));
  return (
    <div className="overflow-x-auto overscroll-x-contain scroll-quiet">
      <div
        className="relative"
        style={{
          width: columns.length * (BOX.width + GAP) - GAP,
          height: rows * STEP + HEAD,
        }}
      >
        {columns.map((column, index) => (
          <p
            key={index}
            className="absolute top-0 type-body-s text-secondary"
            style={{ left: index * (BOX.width + GAP) }}
          >
            {column}
          </p>
        ))}
        <svg
          aria-hidden
          fill="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {lines.map((node) => (
            <path
              key={node.id}
              d={curve(byId.get(node.from!)!, node)}
              strokeWidth={Math.max(2, (node.weight ?? node.share ?? 20) / 6)}
              stroke={
                node.state === "learnt" || node.state === "current"
                  ? "var(--c-bg-signal)"
                  : "var(--c-border-default)"
              }
            />
          ))}
        </svg>
        <ol>
          {nodes.map((node) => (
            <li
              key={node.id}
              className="absolute"
              style={{ ...placeOf(node), ...BOX }}
            >
              <MapNode {...node} onSelect={onSelect} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function MapNode({
  id,
  label,
  note,
  share,
  state,
  part,
  onSelect,
}: OpeningMapNode & Pick<OpeningMapProps, "onSelect">) {
  const quiet = state === "current" ? "text-on-signal" : "text-secondary";
  if (!label) {
    return (
      <p className="flex size-full items-center px-12 type-body-s text-secondary">
        {note}
      </p>
    );
  }
  const words = (
    <>
      <span className="flex w-full items-center justify-between gap-4">
        <span
          className={cx(
            "type-mono-notation",
            state === "current" ? "text-on-signal" : "text-primary"
          )}
        >
          {label}
        </span>
        {share !== undefined ? (
          <span className={cx("type-mono-meta", quiet)}>{share}%</span>
        ) : part ? (
          <span aria-hidden className={cx("type-mono-meta", quiet)}>
            {part}
          </span>
        ) : (
          MARK[state] && (
            <span className={MARK[state].color}>
              <Icon name={MARK[state].icon} size={16} />
            </span>
          )
        )}
      </span>
      <span className={cx("w-full truncate type-body-s", quiet)}>{note}</span>
      {MARK[state] && <span className="sr-only">{MARK[state].said}</span>}
      {part && <span className="sr-only">{part} branches seen</span>}
    </>
  );
  const look = cx(
    "flex size-full flex-col items-start justify-center rounded-md px-12 text-left",
    NODE[state]
  );
  return onSelect ? (
    <button
      type="button"
      aria-current={state === "current" ? "step" : undefined}
      onClick={() => onSelect(id)}
      className={cx(look, "cursor-pointer focus-ring-inset wash")}
    >
      {words}
    </button>
  ) : (
    <div className={look}>{words}</div>
  );
}
