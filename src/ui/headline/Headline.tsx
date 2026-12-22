import { cx } from "../lib/cx";

export interface HeadlineProps {
  /** The plain line: "What’s your". */
  first: string;
  /** The line that carries the feeling, in the italic accent: "username?" */
  second: string;
  /** "page" for the one headline of a screen, "popup" inside a card. */
  size?: "page" | "popup";
  align?: "left" | "center";
  /** The surface behind it. */
  on?: "light" | "signal" | "ink";
}

const SIZE = {
  page: { first: "type-display-l", second: "type-accent-l" },
  // The same size on phones, where the usual H2 is smaller.
  popup: { first: "type-h2 max-tablet:type-h1", second: "type-accent-s" },
};

export function Headline({
  first,
  second,
  size = "page",
  align = "left",
  on = "light",
}: HeadlineProps) {
  const Tag = size === "page" ? "h1" : "h2";
  return (
    // The accent is lime in the dark values, which is what black needs.
    <Tag
      data-theme={on === "ink" ? "dark" : undefined}
      className={cx("flex flex-col", align === "center" && "text-center")}
    >
      <span
        className={cx(
          SIZE[size].first,
          on === "signal" ? "text-on-signal" : "text-primary"
        )}
      >
        {first}{" "}
      </span>
      <span
        className={cx(
          SIZE[size].second,
          on === "signal" ? "text-on-signal" : "text-accent"
        )}
      >
        {second}
      </span>
    </Tag>
  );
}
