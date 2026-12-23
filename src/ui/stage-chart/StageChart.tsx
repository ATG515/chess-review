import type { CSSProperties } from "react";
import { cx } from "../lib/cx";

export interface ChartBar {
  id: string;
  /** The big number, and the height of the bar. */
  value: number;
  /** "You were ahead" */
  label: string;
  /** For phones and tablets. */
  shortLabel?: string;
  /** There is nothing behind it to open. */
  disabled?: boolean;
}

export interface StageChartProps {
  /** Two to four. */
  bars: ChartBar[];
  /** The bar that is open beside the chart. */
  selected?: string;
  onSelect: (bar: string) => void;
}

/** One blunder on its own shouldn't look like a mountain of them. */
const LOWEST_TOP = 6;

/** A bar chart that opens what is behind each bar. */
export function StageChart({ bars, selected, onSelect }: StageChartProps) {
  const top = Math.max(LOWEST_TOP, ...bars.map(({ value }) => value));
  return (
    <div className="flex items-stretch gap-12 tablet:gap-24">
      {bars.map((bar) => {
        const isSelected = bar.id === selected;
        const content = (
          <BarContent bar={bar} top={top} isSelected={isSelected} />
        );
        const className =
          "group flex min-w-0 flex-1 basis-0 flex-col justify-end gap-8 rounded-sm text-left tablet:gap-12";
        if (bar.disabled) {
          return (
            <div key={bar.id} className={className}>
              {content}
            </div>
          );
        }
        return (
          <button
            key={bar.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(bar.id)}
            className={cx(className, "cursor-pointer focus-ring")}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

function BarContent({
  bar,
  top,
  isSelected,
}: {
  bar: ChartBar;
  top: number;
  isSelected: boolean;
}) {
  const { value, label, shortLabel = label, disabled } = bar;
  return (
    <>
      <span
        className={cx(
          "type-numeral-s desktop:type-numeral-m",
          isSelected ? "text-primary" : "text-secondary"
        )}
      >
        {value}
      </span>
      {value > 0 && (
        <span
          aria-hidden
          className={cx(
            "chart-bar rounded-xs transition-opacity motion-fast",
            isSelected ? "bg-result-loss" : "bg-border-default",
            !disabled && "group-hover:opacity-80"
          )}
          style={{ "--share": value / top } as CSSProperties}
        />
      )}
      <span className="type-label-s text-primary desktop:type-title-m">
        <span className="desktop:hidden">{shortLabel}</span>
        <span className="hidden desktop:inline">{label}</span>
      </span>
    </>
  );
}
