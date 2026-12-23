import { useId, useLayoutEffect, useRef } from "react";
import type { MoveQuality } from "@/core";
import { Button } from "../button/Button";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { slideLayout } from "../lib/slideLayout";
import { Tag } from "../tag/Tag";

export interface Moment {
  id: number;
  /** The move as it was played: "16… Bc6". */
  move: string;
  quality: MoveQuality;
  /** What was missed or done well, in one short sentence. */
  title: string;
  /** A chip beside the move, only when it stands out: "Turning point". */
  note?: string;
  /** Why it mattered. */
  text: string;
  /** What to play instead, and why: "Better was Rh5". */
  better?: { title: string; text: string };
  /** Goes on from here, such as to the better move. */
  action?: { label: string; onSelect: () => void };
}

export interface KeyMomentsProps {
  /** In the order they were played. */
  moments: Moment[];
  /** The open one. One at a time. */
  open?: number;
  /** Called with nothing when the open one is closed. */
  onOpen: (id: number | undefined) => void;
}

/** The moves that mattered, each opening into its explanation. */
export function KeyMoments({ moments, open, onOpen }: KeyMomentsProps) {
  return (
    <ol className="flex flex-col gap-8">
      {moments.map((moment) => (
        <MomentCard
          key={moment.id}
          {...moment}
          isOpen={moment.id === open}
          onToggle={() =>
            slideLayout(() =>
              onOpen(moment.id === open ? undefined : moment.id)
            )
          }
        />
      ))}
    </ol>
  );
}

function MomentCard({
  move,
  quality,
  title,
  note,
  text,
  better,
  action,
  isOpen,
  onToggle,
}: Moment & { isOpen: boolean; onToggle: () => void }) {
  const body = useId();
  const card = useRef<HTMLLIElement>(null);
  const wasOpen = useRef(isOpen);
  // Another card closing above can take this one out of view.
  useLayoutEffect(() => {
    if (isOpen && !wasOpen.current) {
      card.current?.scrollIntoView({ block: "nearest" });
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  return (
    <li
      ref={card}
      data-slide
      className={cx(
        "rounded-md border-2 transition-colors motion-fast",
        isOpen
          ? "border-strong bg-surface shadow-elevation-2"
          : "border-transparent bg-inset"
      )}
    >
      <h3>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? body : undefined}
          onClick={onToggle}
          className={cx(
            "flex w-full cursor-pointer items-start gap-12 rounded-md p-12 text-left focus-ring",
            !isOpen && "wash"
          )}
        >
          <ClassificationBadge quality={quality} size="medium" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="flex min-h-24 flex-wrap items-center gap-8">
              <span className="type-label-m text-primary">{move}</span>
              <span className="sr-only">{qualityName(quality)}.</span>
              {note && <Tag label={note} tone="ink" />}
            </span>
            {!isOpen && (
              <span className="type-body-s text-secondary">{title}</span>
            )}
          </span>
          <span
            className={cx(
              "mt-4 grid transition-transform motion-panel",
              isOpen && "rotate-180"
            )}
          >
            <Icon name="chevron-down" size={16} />
          </span>
        </button>
      </h3>
      {isOpen && (
        <div
          id={body}
          className="flex flex-col gap-24 px-12 pt-4 pb-16 transition-opacity motion-panel starting:opacity-0"
        >
          <div className="flex flex-col gap-4">
            <h4 className="type-h3 text-primary">{title}</h4>
            <Explanation text={text} />
          </div>
          {better && (
            <div className="flex flex-col gap-4">
              <h4 className="type-h3 text-primary">{better.title}</h4>
              <Explanation text={better.text} />
            </div>
          )}
          {action && (
            <div>
              <Button
                variant="secondary"
                size="small"
                label={action.label}
                onClick={action.onSelect}
              />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** Better words fade in where the first ones were. */
function Explanation({ text }: { text: string }) {
  return (
    <p key={text} className="type-body-m text-secondary appear">
      {text}
    </p>
  );
}
