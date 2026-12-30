import {
  BoardActions,
  type BoardActionsProps,
} from "../board-actions/BoardActions";
import { cx } from "../lib/cx";
import { IconButton } from "../icon-button/IconButton";

export interface BoardControlBarProps extends Pick<
  BoardActionsProps,
  "actions" | "note"
> {
  /** Where the board is: "19. Qg3", or "Start". */
  position: string;
  atStart: boolean;
  atEnd: boolean;
  onFirst: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onLast: () => void;
  onCopy?: () => void;
  onFlip: () => void;
  /** For a phone: only the steps and the buttons, with their short labels. */
  narrow?: boolean;
}

export function BoardControlBar({
  position,
  atStart,
  atEnd,
  onFirst,
  onPrevious,
  onNext,
  onLast,
  onCopy,
  onFlip,
  actions,
  note,
  narrow = false,
}: BoardControlBarProps) {
  // Two buttons, or a button and a note, need more room. The least used
  // controls then give way sooner.
  const isFull = actions && (actions.length > 1 || note !== undefined);
  const extra = narrow
    ? "hidden"
    : cx("control-extra", isFull && "control-extra-soon");
  return (
    <div
      role="toolbar"
      aria-label="Board"
      className="control-bar flex h-56 items-center gap-2 rounded-md bg-surface p-8 shadow-elevation-1"
    >
      <span className={extra}>
        <IconButton
          icon="first"
          label="First move"
          shortcut="Home"
          disabled={atStart}
          onClick={onFirst}
        />
      </span>
      <IconButton
        icon="chevron-left"
        label="Previous move"
        shortcut="ArrowLeft"
        disabled={atStart}
        onClick={onPrevious}
      />
      <span
        aria-live="polite"
        className={cx(
          "w-96 shrink-0 text-center whitespace-nowrap type-mono-notation text-primary",
          isFull && "control-position"
        )}
      >
        {position}
      </span>
      <IconButton
        icon="chevron-right"
        label="Next move"
        shortcut="ArrowRight"
        disabled={atEnd}
        onClick={onNext}
      />
      <span className={extra}>
        <IconButton
          icon="last"
          label="Last move"
          shortcut="End"
          disabled={atEnd}
          onClick={onLast}
        />
      </span>
      <span
        className={cx(
          "h-24 w-1 bg-border-default",
          narrow ? "hidden" : isFull && "control-roomy"
        )}
      />
      {onCopy && (
        <span className={extra}>
          <IconButton
            icon="copy"
            label="Copy board image"
            shortcut="C"
            onClick={onCopy}
          />
        </span>
      )}
      <span
        className={narrow ? "hidden" : isFull ? "control-roomy" : undefined}
      >
        <IconButton
          icon="flip"
          label="Turn the board"
          shortcut="F"
          onClick={onFlip}
        />
      </span>
      <span className="ml-auto" />
      <BoardActions
        actions={
          narrow
            ? actions?.map(({ label, short = label, ...action }) => ({
                ...action,
                label: short,
              }))
            : actions
        }
        note={note}
      />
    </div>
  );
}
