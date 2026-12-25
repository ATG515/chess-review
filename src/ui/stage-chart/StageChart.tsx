import { type CSSProperties, useEffect, useRef } from "react";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";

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
}

export interface StageChartProps {
  /** The way down to these bars, from the top. The last one is shown. */
  trail: { id: string; label: string }[];
  /** Up to six, the biggest first. */
  bars: StageBar[];
  /** What is counted: "game" or "blunder". */
  unit: string;
  /** When the player stood like that: "After move 10" */
  moment: string;
  /** One that can't be opened further, but was pressed. */
  selected?: string;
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
    <div className="flex flex-1 flex-col justify-between gap-20 tablet:gap-24">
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
      <ul
        key={current.id}
        className="split-chart gap-x-12 gap-y-16 transition-opacity motion-panel desktop:gap-x-20 tablet:gap-y-12 starting:opacity-0"
        style={{ "--bars": bars.length } as CSSProperties}
      >
        {bars.map((bar) => (
          <li
            key={bar.id}
            className="min-w-0 tablet:row-span-2 tablet:grid tablet:grid-rows-subgrid"
          >
            <button
              type="button"
              aria-pressed={bar.opens ? undefined : bar.id === selected}
              onClick={() => onSelect(bar.id)}
              className={cx(
                "group split-chart-item w-full cursor-pointer items-center gap-x-8 gap-y-6 rounded-sm text-left focus-ring transition-opacity motion-fast tablet:row-span-2 tablet:items-start",
                selected && bar.id !== selected && "opacity-60"
              )}
            >
              <Bar bar={bar} top={top} unit={unit} />
            </button>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap items-center gap-x-16 gap-y-4 type-body-s text-secondary">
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
  return (
    <>
      <span
        aria-hidden
        className="col-start-2 row-start-1 type-numeral-xs tablet:hidden"
      >
        {bar.count}
      </span>
      <span
        aria-hidden
        className="col-span-2 row-start-2 flex flex-col gap-8 tablet:col-span-1 tablet:row-start-1 tablet:self-end"
      >
        <span className="hidden text-center type-numeral-s tablet:block">
          {bar.count}
        </span>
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
      </span>
      <span className="col-start-1 row-start-1 flex min-w-0 items-start gap-2 type-label-s text-primary tablet:row-start-2 desktop:type-label-m">
        <span className="min-w-0 wrap-break-word">
          {bar.label}
          <span className="sr-only">{describeNumbers(bar, unit)}</span>
        </span>
        {bar.opens && <Icon name="chevron-right" size={16} />}
      </span>
    </>
  );
}

/** ", 23 games: 6 ahead, 8 level, 9 behind", after the name. */
const describeNumbers = (
  { count, ahead, level, behind }: StageBar,
  unit: string
): string =>
  `, ${count} ${unit}${count === 1 ? "" : "s"}: ${ahead} ahead, ${level} level, ${behind} behind`;
