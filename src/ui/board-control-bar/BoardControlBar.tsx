import type { MoveQuality } from "@/core";
import { Button } from "../button/Button";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { IconButton } from "../icon-button/IconButton";

export interface BoardControlBarProps {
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
  /**
   * The one lime button on the screen: "Try the best move". `done` makes it a
   * quiet one, for something the player has done before.
   */
  action?: { label: string; onSelect: () => void; done?: boolean };
  /** Shown when there is no action: "Best move". */
  note?: { text: string; quality?: MoveQuality };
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
  action,
  note,
}: BoardControlBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Board"
      className="control-bar flex h-56 items-center gap-2 rounded-md bg-surface p-8 shadow-elevation-1"
    >
      <span className="control-extra">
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
        className="w-96 shrink-0 text-center whitespace-nowrap type-mono-notation text-primary"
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
      <span className="control-extra">
        <IconButton
          icon="last"
          label="Last move"
          shortcut="End"
          disabled={atEnd}
          onClick={onLast}
        />
      </span>
      <span className="h-24 w-1 bg-border-default" />
      {onCopy && (
        <IconButton
          icon="copy"
          label="Copy board image"
          shortcut="C"
          onClick={onCopy}
        />
      )}
      <IconButton
        icon="flip"
        label="Turn the board"
        shortcut="F"
        onClick={onFlip}
      />
      <span className="ml-auto" />
      {action ? (
        <Button
          variant={action.done ? "secondary" : "primary"}
          label={action.label}
          onClick={action.onSelect}
        />
      ) : (
        note && (
          <span className="flex items-center gap-8 px-12 type-label-m text-secondary">
            {note.quality && <ClassificationBadge quality={note.quality} />}
            {note.text}
          </span>
        )
      )}
    </div>
  );
}
