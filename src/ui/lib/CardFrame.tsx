import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "../icon/Icon";
import { CountUp } from "./CountUp";
import { cx } from "./cx";

export interface CardFrameProps {
  title: string;
  /** The heading's level on its screen. */
  level?: 2 | 3;
  /** Where the whole card leads. Adds the chevron after the title. */
  href?: string;
  /** Where that is, for screen readers, when the title doesn't say it. */
  hrefNote?: string;
  /** At the end of the title's line. */
  tag?: ReactNode;
  count: number;
  /** Goes on from the number: "blunders". */
  caption?: string;
  /** The black card. */
  onInk?: boolean;
  /**
   * Which part takes the room that is left beside a taller card. "top" keeps
   * panels of the same height in line.
   */
  grows?: "panel" | "top";
  /** What is in the panel. Without it there is no panel. */
  children?: ReactNode;
}

/**
 * The one structure of every card about a number: the title with its chevron,
 * the number and what it counts, then a panel that each card fills its own way.
 * Buttons in the panel need `relative z-2`, to lie on top of the card's link.
 */
export function CardFrame({
  title,
  level = 3,
  href,
  hrefNote,
  tag,
  count,
  caption,
  onInk = false,
  grows = "panel",
  children,
}: CardFrameProps) {
  const Heading = `h${level}` as const;
  return (
    <section
      className={cx(
        "group relative isolate flex h-full flex-col rounded-2xl p-8 shadow-elevation-1",
        onInk ? "bg-ink text-on-ink" : "bg-surface text-primary"
      )}
    >
      <div
        className={cx(
          "flex flex-col gap-24 px-16 pt-16 pb-24",
          grows === "top" && "flex-1"
        )}
      >
        <div className="flex items-start justify-between gap-8">
          <Heading className="min-w-0 type-h4">
            {href ? (
              // The link's own area covers the card.
              <Link
                href={href}
                className="rounded-sm focus-ring after:absolute after:inset-0 after:z-1 after:rounded-2xl"
              >
                <TitleWithChevron title={title} />
                {hrefNote && <span className="sr-only"> {hrefNote}</span>}
              </Link>
            ) : (
              title
            )}
          </Heading>
          {tag}
        </div>
        <p className="flex items-center gap-12 type-title-m">
          <span
            // The dark accent, because the card is black in both themes.
            data-theme={onInk ? "dark" : undefined}
            className={cx("type-numeral-m", onInk && "text-accent")}
          >
            <CountUp value={count} />
          </span>{" "}
          {caption && <span className="min-w-0 flex-1">{caption}</span>}
        </p>
      </div>
      {children && (
        <div
          // The dark values, whatever the app's theme is.
          data-theme={onInk ? "dark" : undefined}
          className={cx(
            "flex flex-col rounded-lg bg-inset p-16 text-primary",
            grows === "panel" && "flex-1"
          )}
        >
          {children}
        </div>
      )}
    </section>
  );
}

/** The chevron stays with the last word when a long title wraps. */
function TitleWithChevron({ title }: { title: string }) {
  const lastWord = title.lastIndexOf(" ") + 1;
  return (
    <>
      {title.slice(0, lastWord)}
      <span className="inline-flex items-center gap-6">
        {title.slice(lastWord)}
        <span className="transition-transform motion-fast group-hover:translate-x-2">
          <Icon name="chevron-right" size={16} />
        </span>
      </span>
    </>
  );
}
