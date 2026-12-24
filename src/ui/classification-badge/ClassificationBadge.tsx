import type { MoveQuality } from "@/core";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface ClassificationBadgeProps {
  quality: MoveQuality;
  /** Small in lists, medium on the board, large in recaps, huge on the landing page, chip with its name. */
  size?: "small" | "medium" | "large" | "huge" | "chip";
  /** Read its name aloud. Turn it on when the name isn't written beside it. */
  announced?: boolean;
}

const LOOK: Record<
  MoveQuality,
  {
    name: string;
    solid: string;
    tint: string;
    symbol?: string;
    icon?: IconName;
  }
> = {
  brilliant: {
    name: "Brilliant",
    solid: "bg-move-brilliant-solid text-move-brilliant-on",
    tint: "bg-move-brilliant-tint",
    symbol: "!!",
  },
  great: {
    name: "Great",
    solid: "bg-move-great-solid text-move-great-on",
    tint: "bg-move-great-tint",
    symbol: "!",
  },
  best: {
    name: "Best",
    solid: "bg-move-best-solid text-move-best-on",
    tint: "bg-move-best-tint",
    icon: "star",
  },
  excellent: {
    name: "Excellent",
    solid: "bg-move-excellent-solid text-move-excellent-on",
    tint: "bg-move-excellent-tint",
    icon: "thumbs-up",
  },
  good: {
    name: "Good",
    solid: "bg-move-good-solid text-move-good-on",
    tint: "bg-move-good-tint",
    icon: "check",
  },
  inaccuracy: {
    name: "Inaccuracy",
    solid: "bg-move-inaccuracy-solid text-move-inaccuracy-on",
    tint: "bg-move-inaccuracy-tint",
    symbol: "?!",
  },
  mistake: {
    name: "Mistake",
    solid: "bg-move-mistake-solid text-move-mistake-on",
    tint: "bg-move-mistake-tint",
    symbol: "?",
  },
  miss: {
    name: "Miss",
    solid: "bg-move-miss-solid text-move-miss-on",
    tint: "bg-move-miss-tint",
    icon: "close",
  },
  blunder: {
    name: "Blunder",
    solid: "bg-move-blunder-solid text-move-blunder-on",
    tint: "bg-move-blunder-tint",
    symbol: "??",
  },
  forced: {
    name: "Forced",
    solid: "bg-move-forced-solid text-move-forced-on",
    tint: "bg-move-forced-tint",
    icon: "arrow-right",
  },
  book: {
    name: "Book",
    solid: "bg-move-book-solid text-move-book-on",
    tint: "bg-move-book-tint",
    icon: "book",
  },
};

export const qualityName = (quality: MoveQuality) => LOOK[quality].name;

/** The symbols are drawings, not text to read, so they scale with the badge. */
const SIZE = {
  small: "size-16",
  medium: "size-24 border border-surface",
  large: "size-32 border border-surface",
  huge: "size-64",
  chip: "size-16",
};

export function ClassificationBadge({
  quality,
  size = "small",
  announced = false,
}: ClassificationBadgeProps) {
  const { name, solid, tint, symbol, icon } = LOOK[quality];
  const chip = size === "chip";
  const mark = (
    <span
      role={announced && !chip ? "img" : undefined}
      aria-label={announced && !chip ? name : undefined}
      aria-hidden={announced && !chip ? undefined : true}
      className={cx(
        "grid shrink-0 place-items-center rounded-round",
        SIZE[size],
        solid
      )}
    >
      {icon ? (
        <span className="size-2/3 fit-icon">
          <Icon name={icon} size={16} />
        </span>
      ) : (
        <svg viewBox="0 0 16 16" className="size-full" aria-hidden>
          <text
            x="8"
            y="11.2"
            textAnchor="middle"
            fill="currentColor"
            className="badge-symbol"
          >
            {symbol}
          </text>
        </svg>
      )}
    </span>
  );
  if (!chip) return mark;
  return (
    <span
      className={cx(
        "inline-flex h-24 w-fit items-center gap-6 rounded-round pr-8 pl-4 type-label-xs text-primary",
        tint
      )}
    >
      {mark}
      {name}
    </span>
  );
}
