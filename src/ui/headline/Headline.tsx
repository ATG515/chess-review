import { cx } from "../lib/cx";

export interface HeadlineProps {
  /** The plain line: "What’s your". */
  first: string;
  /** The line that carries the feeling, in the italic accent: "username?" */
  second?: string;
  /**
   * "page" fills an empty page. "screen" heads a screen full of cards, in one
   * line on a computer. "popup" is for a card that asks something. "panel" is
   * for the panel beside a board, where the second line can be left out.
   */
  size?: "page" | "screen" | "popup" | "panel";
  align?: "left" | "center";
  /** The surface behind it. */
  on?: "light" | "signal" | "ink";
  /** "danger" turns the second line red. */
  tone?: "accent" | "danger";
}

/**
 * The serif is narrow and light, so it is set a quarter larger than the
 * words beside it. Each accent style is made for one heading: L for Display,
 * M for H1, S for H2, Quote for H3 and XS for H4. M also fits H2 on phones.
 */
const SIZE = {
  page: { first: "type-display-l", second: "type-accent-l" },
  screen: {
    first: "type-h2 tablet:type-h1",
    second: "type-accent-m",
  },
  // The same size on phones, where the usual H2 is smaller.
  popup: {
    first: "type-h2 max-tablet:type-h1",
    second: "type-accent-s",
  },
  panel: { first: "type-h3", second: "type-accent-quote" },
};

export function Headline({
  first,
  second,
  size = "page",
  align = "left",
  on = "light",
  tone = "accent",
}: HeadlineProps) {
  const Tag = size === "popup" || size === "panel" ? "h2" : "h1";
  return (
    // The accent is lime in the dark values, which is what black needs.
    <Tag
      data-theme={on === "ink" ? "dark" : undefined}
      className={cx(
        "flex flex-col",
        size === "screen" &&
          "desktop:flex-row desktop:flex-wrap desktop:items-baseline desktop:gap-x-8",
        align === "center" && "text-center"
      )}
    >
      <span
        className={cx(
          SIZE[size].first,
          on === "signal" ? "text-on-signal" : "text-primary"
        )}
      >
        {first}{" "}
      </span>
      {second && (
        <span
          className={cx(
            SIZE[size].second,
            on === "signal"
              ? "text-on-signal"
              : tone === "danger"
                ? "text-status-danger"
                : "text-accent"
          )}
        >
          {second}
        </span>
      )}
    </Tag>
  );
}
