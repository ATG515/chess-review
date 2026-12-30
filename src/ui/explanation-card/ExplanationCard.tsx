import type { ReactNode } from "react";
import type { Side } from "@/core";
import { Headline, type HeadlineProps } from "../headline/Headline";
import { cx } from "../lib/cx";
import { Tag, type TagProps } from "../tag/Tag";

export interface ExplanationCardProps {
  /** The move it is about, with its number: "3…Bc5". Left out when it is about more. */
  move?: { label: string; side: Side };
  /** In the same place when no move is on the board yet: "You play White". */
  label?: string;
  /** Something to know about the move, on the right: "Mistake". */
  tag?: Pick<TagProps, "label" | "tone" | "icon">;
  /** The plain line, then the line that carries the feeling. */
  first: string;
  second?: string;
  /** "danger" turns the second line red, such as off the line. */
  tone?: HeadlineProps["tone"];
  text?: string;
  /** Keeps one height beside a board, so nothing jumps from move to move. */
  steady?: boolean;
  /** One button under the words. */
  children?: ReactNode;
}

/** The black card that explains what is on the board. */
export function ExplanationCard({
  move,
  label,
  tag,
  first,
  second,
  tone,
  text,
  steady = false,
  children,
}: ExplanationCardProps) {
  return (
    <section
      className={cx(
        "flex shrink-0 flex-col rounded-2xl bg-ink p-20 text-on-ink shadow-elevation-1",
        steady ? "gap-12 desktop:p-24" : "gap-16 desktop:p-28"
      )}
    >
      {(move || label || tag) && (
        <div className="flex h-24 items-center gap-8">
          {move && (
            <>
              <span
                role="img"
                aria-label={move.side === "white" ? "White" : "Black"}
                className={cx(
                  "size-12 rounded-round border border-surface",
                  move.side === "white" ? "bg-surface" : "bg-ink"
                )}
              />
              <span className="type-mono-notation">{move.label}</span>
            </>
          )}
          {!move && label && (
            <span className="type-label-m text-on-ink-muted">{label}</span>
          )}
          {tag && (
            <span className="ml-auto flex">
              <Tag {...tag} />
            </span>
          )}
        </div>
      )}
      <div
        key={`${move?.label ?? label} ${first} ${second}`}
        role="status"
        className="flex flex-col gap-12 transition-opacity motion-panel starting:opacity-0"
      >
        <Headline
          first={first}
          second={second}
          size="popup"
          on="ink"
          tone={tone}
        />
        {(text || steady) && (
          <p
            className={cx(
              "type-body-l text-on-ink-muted",
              // Room for two lines.
              steady && "desktop:min-h-56"
            )}
          >
            {text}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}
