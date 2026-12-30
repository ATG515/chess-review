import Link from "next/link";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Piece, type PieceProps } from "../piece/Piece";

export interface EndgameTypeRowProps {
  name: string;
  /** The two that tell the type apart: a rook and a pawn. */
  pieces: [PieceProps, PieceProps];
  /** How many endgames there are, and how many of them are done. */
  total: number;
  /** Learnt and not passed yet. */
  learnt?: number;
  passed?: number;
  /** Its endgames are the ones beside the list. It only shows on a computer. */
  active?: boolean;
  href: string;
}

/** One type of endgame, in the list that leads to its positions. */
export function EndgameTypeRow({
  name,
  pieces,
  total,
  learnt = 0,
  passed = 0,
  active = false,
  href,
}: EndgameTypeRowProps) {
  const isStarted = learnt + passed > 0;
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      // The list beside it changes, and the page stays where it is.
      scroll={false}
      className={cx(
        "flex items-center gap-12 rounded-lg p-12 focus-ring transition-colors motion-fast",
        active ? "wash desktop:bg-signal-subtle" : "wash"
      )}
    >
      <span className="flex shrink-0">
        {pieces.map((piece, index) => (
          <span key={index} className={cx("size-32", index > 0 && "-ml-8")}>
            <Piece {...piece} />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-4">
        <span className="type-title-m text-primary">{name}</span>
        <span className="type-label-s text-secondary">
          {isStarted
            ? passed
              ? `${passed} of ${total} passed`
              : `${learnt} of ${total} learnt`
            : `${total} ${total === 1 ? "position" : "positions"}`}
        </span>
        {isStarted && (
          <span aria-hidden className="flex gap-4 pt-4">
            {Array.from({ length: total }, (_, index) => (
              <span
                key={index}
                className={cx(
                  "relative h-6 flex-1 overflow-hidden rounded-round",
                  "bg-border-default",
                  active && "desktop:bg-surface"
                )}
              >
                {index < passed + learnt && (
                  <span
                    className={cx(
                      "absolute inset-0 bg-signal",
                      index >= passed && "opacity-50"
                    )}
                  />
                )}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="shrink-0 text-secondary">
        <Icon name="chevron-right" />
      </span>
    </Link>
  );
}
