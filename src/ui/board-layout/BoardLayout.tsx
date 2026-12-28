import type { ReactNode } from "react";
import { cx } from "../lib/cx";

export interface BoardLayoutProps {
  /** Back button and title. */
  header?: ReactNode;
  /** The opponent's row, above the board. */
  above?: ReactNode;
  /** The Eval bar. From tablet up. */
  side?: ReactNode;
  board: ReactNode;
  /** Your row, below the board. */
  below?: ReactNode;
  /** Under the board: a control bar, or a move strip on phones. */
  controls?: ReactNode;
  /** Beside the board from desktop, under it before that. */
  panel: ReactNode;
}

/** The height that everything but the board takes, so the board gets the rest. */
const ROOM = { base: 64, players: 96, header: 72, controls: 76 };

/** What the Eval bar and its gap take. Without one, the board grows a little. */
const SIDE = { bar: 44, none: 28 };

/**
 * The board is as large as the window allows, in both directions, so both
 * players and the controls are always in view.
 */
export function BoardLayout({
  header,
  above,
  side,
  board,
  below,
  controls,
  panel,
}: BoardLayoutProps) {
  const room =
    ROOM.base +
    (above || below ? ROOM.players : 0) +
    (header ? ROOM.header : 0) +
    (controls ? ROOM.controls : 0);
  return (
    <div
      className="board-layout"
      style={
        {
          "--board-room": `${room}px`,
          "--board-side": `${side ? SIDE.bar : SIDE.none}px`,
        } as React.CSSProperties
      }
    >
      <div className="flex min-w-0 flex-col">
        {header && <div className="pb-12 tablet:pb-28">{header}</div>}
        <div className="flex gap-8">
          {side && (
            // As tall as the board, without the players' rows.
            <div
              className={cx(
                "hidden tablet:block",
                above && "pt-40",
                below && "pb-40"
              )}
            >
              {side}
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            {above}
            {board}
            {below}
          </div>
        </div>
        {controls && <div className="pt-12 tablet:pt-24">{controls}</div>}
      </div>
      <div className="relative min-w-0">{panel}</div>
    </div>
  );
}
