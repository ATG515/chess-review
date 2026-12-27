import type { Side } from "@/core";
import { cx } from "../lib/cx";
import { Piece, type PieceRole } from "../piece/Piece";

export interface IdeaListItem {
  /** A square, a few squares, or a piece. Left out, the rows are numbered. */
  mark?: string | { piece: PieceRole; side: Side };
  title: string;
  text: string;
}

export interface IdeaListProps {
  /** What the ideas are, read aloud: "Key squares and pieces". */
  label: string;
  items: IdeaListItem[];
  selected: number;
  onSelect: (index: number) => void;
}

/** Ideas to press. The one that is pressed is shown on the board. */
export function IdeaList({ label, items, selected, onSelect }: IdeaListProps) {
  return (
    <ul aria-label={label} className="flex flex-col gap-8">
      {items.map(({ mark, title, text }, index) => (
        <li key={title}>
          <button
            type="button"
            aria-pressed={index === selected}
            onClick={() => onSelect(index)}
            className={cx(
              "flex w-full cursor-pointer items-start gap-16 rounded-lg p-16 text-left focus-ring transition-colors motion-fast wash",
              index === selected ? "bg-signal-subtle" : "bg-inset"
            )}
          >
            <span
              className={cx(
                "shrink-0 type-title-l text-primary",
                mark ? "w-64" : "w-20"
              )}
            >
              {typeof mark === "object" ? (
                <span className="block size-36">
                  <Piece color={mark.side} type={mark.piece} />
                </span>
              ) : (
                (mark ?? index + 1)
              )}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-4">
              <span className="type-title-m text-primary">{title}</span>
              <span className="type-body-m text-secondary">{text}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
