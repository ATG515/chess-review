import { Fragment } from "react";
import type { MoveQuality } from "@/core";
import { Button } from "../button/Button";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";

export interface BoardAction {
  label: string;
  /** Takes the label's place beside another button in a narrow control bar. */
  short?: string;
  onSelect: () => void;
  /** For the lesser of two, or something the player has done before. */
  quiet?: boolean;
}

export interface BoardActionsProps {
  /** What can be done from this board, the main one last. Two at most. */
  actions?: BoardAction[];
  /** Shown when there is nothing to do: "Best move". */
  note?: { text: string; quality?: MoveQuality };
  /** Fills the row, for phones. */
  wide?: boolean;
}

/** The one place for the buttons that belong to the board. */
export function BoardActions({
  actions = [],
  note,
  wide = false,
}: BoardActionsProps) {
  if (actions.length) {
    return (
      <div className="flex gap-8">
        {actions.map(({ label, short, onSelect, quiet }) => {
          const button = {
            variant: quiet ? "secondary" : "primary",
            fullWidth: wide,
            onClick: onSelect,
          } as const;
          const canShorten = short && !wide && actions.length > 1;
          return (
            <Fragment key={label}>
              <span
                className={cx(
                  wide && "min-w-0 flex-1",
                  canShorten && "control-roomy"
                )}
              >
                <Button {...button} label={label} />
              </span>
              {canShorten && (
                <span className="control-tight">
                  <Button {...button} label={short} />
                </span>
              )}
            </Fragment>
          );
        })}
      </div>
    );
  }
  return (
    <span className="flex h-control-md items-center justify-center gap-8 px-12 type-label-m text-secondary">
      {note?.quality && <ClassificationBadge quality={note.quality} />}
      {note?.text}
    </span>
  );
}
