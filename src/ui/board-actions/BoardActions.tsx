import { Fragment } from "react";
import type { MoveQuality } from "@/core";
import { Button, type ButtonProps } from "../button/Button";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";

export interface BoardAction {
  label: string;
  /** Takes the label's place beside another button in a narrow control bar. */
  short?: string;
  onSelect: () => void;
  /** For the lesser of two, or something the player has done before. */
  quiet?: boolean;
  icon?: ButtonProps["leadingIcon"];
}

export interface BoardActionsProps {
  /** What can be done from this board, the main one last. Two at most. */
  actions?: BoardAction[];
  /** "Best move". Beside a button, it makes room when the bar is narrow. */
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
  const words = (
    <span className="flex h-control-md shrink-0 items-center justify-center gap-8 px-12 type-label-m text-secondary">
      {note?.quality && <ClassificationBadge quality={note.quality} />}
      {note?.text}
    </span>
  );
  if (actions.length) {
    return (
      <div className="flex gap-8">
        {note && (
          <span className={wide ? undefined : "control-roomy"}>{words}</span>
        )}
        {actions.map(({ label, short, onSelect, quiet, icon }) => {
          const button = {
            variant: quiet ? "secondary" : "primary",
            leadingIcon: icon,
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
  return words;
}
