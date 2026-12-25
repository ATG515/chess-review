import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Tag } from "../tag/Tag";

export interface StageBar {
  id: string;
  /** "1…d5" or "Walked into a tactic" */
  label: string;
  count: number;
  /** How the player stood. Together they are all of `count`. */
  ahead: number;
  level: number;
  behind: number;
  /** Pressing it shows what it is made of. */
  opens?: boolean;
  /** The one to look into first. At most one bar. */
  isCore?: boolean;
}

export interface StageChartProps {
  /** The way down to these bars, from the top. The last one is shown. */
  trail: { id: string; label: string }[];
  /** Up to six, the biggest first, unless they have an order of their own. */
  bars: StageBar[];
  /** What is counted: "game" or "blunder". */
  unit: string;
  /** When the player stood like that: "After move 10" */
  moment: string;
  /** One that can't be opened further, but was pressed. */
  selected?: string;
  /** Filter chips, beside the way down. */
  filter?: ReactNode;
  /** With the id of a bar, or of a step of the trail. */
  onSelect: (id: string) => void;
}

const PARTS = [
  { id: "ahead", label: "Ahead", color: "bg-result-win" },
  { id: "level", label: "Level", color: "bg-result-draw" },
  { id: "behind", label: "Behind", color: "bg-result-loss" },
] as const;

/** One on its own shouldn't look like a mountain of them. */
const LOWEST_TOP = 4;

/** Where a stage of the game goes wrong, one layer of reasons at a time. */
export function StageChart({
  trail,
  bars,
  unit,
  moment,
  selected,
  filter,
  onSelect,
}: StageChartProps) {
  const top = Math.max(LOWEST_TOP, ...bars.map(({ count }) => count));
  const current = trail[trail.length - 1];
  const place = useRef<HTMLSpanElement>(null);

  // The pressed bar is gone by now. Without this the keyboard starts over at
  // the top of the page.
  useEffect(() => {
    if (document.activeElement === document.body) {
      place.current?.focus({ preventScroll: true });
    }
  }, [current.id]);

  return (
    <div className="split-chart flex flex-1 flex-col justify-between gap-20 tablet:gap-24">
      <div className="flex flex-col-reverse gap-16 tablet:min-h-32 tablet:flex-row tablet:items-center tablet:justify-between">
        <nav aria-label="Bars shown">
          <ol className="flex flex-wrap items-center gap-4 type-label-m">
            {trail.map(({ id, label }) => (
              <li key={id} className="flex items-center gap-4">
                {id === current.id ? (
                  <span
                    ref={place}
                    tabIndex={-1}
                    aria-current="true"
                    className="text-primary outline-none"
                  >
                    {label}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelect(id)}
                      className="relative hit-area cursor-pointer rounded-xs text-secondary focus-ring hover:text-primary"
                    >
                      {label}
                    </button>
                    <Icon name="chevron-right" size={16} />
                  </>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {filter}
      </div>
      <ul
        key={current.id}
        className="split-chart-bars transition-opacity motion-panel starting:opacity-0"
        style={{ "--bars": bars.length } as CSSProperties}
      >
        {bars.map((bar) => (
          <li key={bar.id}>
            <button
              type="button"
              aria-pressed={bar.opens ? undefined : bar.id === selected}
              onClick={() => onSelect(bar.id)}
              className={cx(
                "group split-chart-item w-full cursor-pointer items-center rounded-sm text-left focus-ring transition-opacity motion-fast",
                selected && bar.id !== selected && "opacity-60"
              )}
            >
              <Bar bar={bar} top={top} unit={unit} />
            </button>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap items-center gap-x-12 gap-y-4 type-body-s tablet:gap-x-16 text-secondary">
        {moment}:
        {PARTS.map(({ id, label, color }) => (
          <span key={id} className="flex items-center gap-6">
            <span aria-hidden className={cx("size-12 rounded-xs", color)} />
            {label}
          </span>
        ))}
      </p>
    </div>
  );
}

function Bar({ bar, top, unit }: { bar: StageBar; top: number; unit: string }) {
  const core = bar.isCore && <Tag label="Core problem" tone="ink" />;
  return (
    <>
      <span className="flex min-w-0 items-center gap-2 type-label-m text-primary pr-8">
        <span className="min-w-0 wrap-break-word">
          {bar.label}
          <span className="sr-only">{describeNumbers(bar, unit)}</span>
        </span>
        {bar.opens && <Icon name="chevron-right" size={16} />}
      </span>
      <span
        aria-hidden
        className="split-chart-above flex items-center gap-8 type-numeral-xs"
      >
        {core}
        {bar.count}
      </span>
      <span aria-hidden className="split-chart-row flex items-center gap-12">
        <span
          className="split-bar transition-opacity motion-fast group-hover:opacity-80"
          style={{ "--share": bar.count / top } as CSSProperties}
        >
          {PARTS.filter(({ id }) => bar[id]).map(({ id, color }) => (
            <span
              key={id}
              className={cx("rounded-xs", color)}
              style={{ "--part": bar[id] } as CSSProperties}
            />
          ))}
        </span>
        <span className="split-chart-behind flex items-center gap-12 type-numeral-s">
          {bar.count}
          {core}
        </span>
      </span>
    </>
  );
}

/** ", 23 games: 6 ahead, 8 level, 9 behind", after the name. */
const describeNumbers = (
  { count, ahead, level, behind, isCore }: StageBar,
  unit: string
): string =>
  `, ${count} ${unit}${count === 1 ? "" : "s"}: ${ahead} ahead, ${level} level, ${behind} behind${isCore ? ". Core problem" : ""}`;
