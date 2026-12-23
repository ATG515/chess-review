import type { CSSProperties, MouseEvent } from "react";
import { cx } from "../lib/cx";

export interface ChartBar {
  id: string;
  /** "17" or "3/6". */
  value: string;
  /** For phones and tablets, when the usual one is too wide. */
  shortValue?: string;
  /** "You were ahead" */
  label: string;
  shortLabel?: string;
  /** What the number means: "One every 10 moves". */
  note: string;
  shortNote?: string;
  /** From the top down. Coral ones are what the screen is about. */
  blocks: { id: string; tone: "coral" | "quiet" }[];
  /** There is nothing behind it to open. */
  disabled?: boolean;
}

export interface StageChartProps {
  /** Two to four. */
  bars: ChartBar[];
  /** The bar that is open beside the chart. */
  selected?: string;
  /** The block that is open beside the chart. It gets a dark outline. */
  selectedBlock?: string;
  /** `block` is missing when the bar itself is pressed. */
  onSelect: (bar: string, block?: string) => void;
}

/** With fewer blocks than this they would be too tall to look like blocks. */
const FEWEST_ROWS = 6;

/** A bar chart made of blocks, one for each blunder or game. */
export function StageChart({
  bars,
  selected,
  selectedBlock,
  onSelect,
}: StageChartProps) {
  const rows = Math.max(
    FEWEST_ROWS,
    ...bars.map(({ blocks }) => blocks.length)
  );
  return (
    <div className="flex items-stretch gap-12 tablet:gap-24">
      {bars.map((bar) => {
        const isSelected = bar.id === selected;
        const content = (
          <BarContent
            bar={bar}
            rows={rows}
            isSelected={isSelected}
            selectedBlock={selectedBlock}
          />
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
        // One stop for the keyboard. The card beside it steps through the rest.
        return (
          <button
            key={bar.id}
            type="button"
            aria-pressed={isSelected}
            onClick={(event) => onSelect(bar.id, readBlock(event))}
            className={cx(className, "cursor-pointer focus-ring")}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

const readBlock = ({ target }: MouseEvent): string | undefined =>
  (target instanceof Element &&
    target.closest<HTMLElement>("[data-block]")?.dataset.block) ||
  undefined;

function BarContent({
  bar,
  rows,
  isSelected,
  selectedBlock,
}: {
  bar: ChartBar;
  rows: number;
  isSelected: boolean;
  selectedBlock?: string;
}) {
  const { value, shortValue = value, label, shortLabel = label } = bar;
  const { note, shortNote = note, blocks, disabled } = bar;
  return (
    <>
      <span
        className={cx(
          "type-numeral-s desktop:type-numeral-m",
          isSelected ? "text-primary" : "text-secondary"
        )}
      >
        <span className="desktop:hidden">{shortValue}</span>
        <span className="hidden desktop:inline">{value}</span>
      </span>
      <span
        aria-hidden
        className={cx(
          "flex flex-col transition-opacity motion-fast",
          !disabled && "group-hover:opacity-80"
        )}
        style={{ "--rows": rows } as CSSProperties}
      >
        {blocks.map(({ id, tone }) => (
          <span key={id} data-block={id} className="chart-block">
            <span
              className={cx(
                "rounded-xs",
                tone === "coral" ? "bg-result-loss" : "bg-border-default",
                id === selectedBlock &&
                  "relative outline-2 outline-icon-primary"
              )}
            />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-col gap-2">
        <span className="type-label-s text-primary desktop:type-title-m">
          <span className="desktop:hidden">{shortLabel}</span>
          <span className="hidden desktop:inline">{label}</span>
        </span>
        <span className="type-caption text-secondary desktop:type-body-s">
          <span className="desktop:hidden">{shortNote}</span>
          <span className="hidden desktop:inline">{note}</span>
        </span>
      </span>
    </>
  );
}
