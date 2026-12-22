import { useEffect, useRef, useState } from "react";
import { Button } from "../button/Button";
import { IconButton } from "../icon-button/IconButton";
import { cx } from "../lib/cx";

export interface PlayActionsProps {
  /** Off while the computer thinks and before the first move. */
  canUndo: boolean;
  onUndo: () => void;
  /** Called after the player has confirmed. */
  onResign: () => void;
  onFlip: () => void;
  /** Fills the width on phones. */
  fullWidth?: boolean;
}

/** The buttons under the moves while a game is going on. */
export function PlayActions({
  canUndo,
  onUndo,
  onResign,
  onFlip,
  fullWidth = false,
}: PlayActionsProps) {
  const [asking, setAsking] = useState(false);
  const keepPlaying = useRef<HTMLButtonElement>(null);
  const resign = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);

  // The keyboard goes to the safe answer, and back to Resign afterwards.
  useEffect(() => {
    if (asking) keepPlaying.current?.focus();
    else if (asked.current) resign.current?.focus();
    asked.current = asking;
  }, [asking]);

  if (asking) {
    return (
      <div
        role="group"
        aria-label="Resign this game?"
        className="flex flex-wrap items-center justify-end gap-8 appear"
        onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
      >
        <p
          className={cx(
            "type-title-m text-primary",
            fullWidth ? "w-full px-8 pt-4" : "flex-1"
          )}
        >
          Resign this game?
        </p>
        <Answer grow={fullWidth}>
          <Button
            ref={keepPlaying}
            label="Keep playing"
            fullWidth={fullWidth}
            onClick={() => setAsking(false)}
          />
        </Answer>
        <Answer grow={fullWidth}>
          <Button
            variant="danger"
            label="Resign"
            fullWidth={fullWidth}
            onClick={onResign}
          />
        </Answer>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-8 appear">
      <Answer grow={fullWidth}>
        <Button
          label="Undo"
          leadingIcon="history"
          disabled={!canUndo}
          fullWidth={fullWidth}
          onClick={onUndo}
        />
      </Answer>
      <Answer grow={fullWidth}>
        <Button
          ref={resign}
          label="Resign"
          fullWidth={fullWidth}
          onClick={() => setAsking(true)}
        />
      </Answer>
      {!fullWidth && <span className="flex-1" />}
      <IconButton
        icon="flip"
        label="Flip board"
        shortcut="F"
        onClick={onFlip}
      />
    </div>
  );
}

function Answer({
  grow,
  children,
}: {
  grow: boolean;
  children: React.ReactNode;
}) {
  return <div className={grow ? "flex-1" : undefined}>{children}</div>;
}
