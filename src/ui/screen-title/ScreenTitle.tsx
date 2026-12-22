import { cx } from "../lib/cx";

export interface ScreenTitleProps {
  /** The plain words: "Pick a game". */
  first: string;
  /** The words that carry the feeling, in the italic accent. */
  second: string;
  /** Large for a screen with nothing beside its title. */
  size?: "medium" | "large";
  align?: "left" | "center";
}

const SIZE = {
  medium: {
    first: "type-h2",
    second: "type-accent-m tablet:type-accent-s",
  },
  large: { first: "type-h2 tablet:type-h1", second: "type-accent-m" },
};

/** One line on a wide screen, two on a phone. */
export function ScreenTitle({
  first,
  second,
  size = "medium",
  align = "left",
}: ScreenTitleProps) {
  return (
    <h1
      className={cx(
        "flex flex-col tablet:flex-row tablet:flex-wrap tablet:items-baseline tablet:gap-x-12",
        align === "center" && "items-center text-center tablet:justify-center"
      )}
    >
      <span className={cx("text-primary", SIZE[size].first)}>{first} </span>
      <span className={cx("text-accent", SIZE[size].second)}>{second}</span>
    </h1>
  );
}
