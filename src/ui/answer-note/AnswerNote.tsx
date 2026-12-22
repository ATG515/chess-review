import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface AnswerNoteProps {
  state?: "hint" | "right" | "again";
  title: string;
  /** What to look for, or what the tried move allowed. */
  body: string;
}

const LOOK: Record<
  NonNullable<AnswerNoteProps["state"]>,
  { icon: IconName; note: string; tile: string }
> = {
  hint: {
    icon: "idea",
    note: "bg-inset",
    tile: "bg-signal-subtle text-accent",
  },
  right: {
    icon: "check",
    note: "bg-status-success-bg",
    tile: "bg-surface text-status-success",
  },
  again: {
    icon: "repeat",
    note: "bg-status-danger-bg",
    tile: "bg-surface text-status-danger",
  },
};

export function AnswerNote({ state = "hint", title, body }: AnswerNoteProps) {
  const { icon, note, tile } = LOOK[state];
  return (
    <div
      role="status"
      className={cx(
        "flex gap-12 rounded-lg p-16 transition-colors motion-fast",
        note
      )}
    >
      <span
        className={cx(
          "grid size-32 shrink-0 place-items-center rounded-round",
          tile
        )}
      >
        <Icon name={icon} size={20} />
      </span>
      <span key={title + body} className="flex flex-col gap-2 appear">
        <span className="type-title-l text-primary">{title}</span>
        <span className="type-body-m text-secondary">{body}</span>
      </span>
    </div>
  );
}
