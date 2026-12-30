import type { ReactNode } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { EndgamePosition, EndgameState } from "@/lib/endgames";
import {
  Board,
  BoardControlBar,
  type BoardControlBarProps,
  BoardHeader,
  BoardLayout,
  type BoardProps,
  Button,
  EvalBar,
  IconButton,
  MovesGrid,
} from "@/ui";
import { cx } from "../cx";
import type { Evaluation } from "./evaluation";
import type { ShownBoard } from "./useEndgames";
import { nameOf, otherSide } from "./words";

export interface EndgameBoardProps {
  position: EndgamePosition;
  subtitle: string;
  shown: ShownBoard;
  moves: EndgameState["moves"];
  board?: Pick<
    BoardProps,
    "legalMoves" | "onMove" | "quality" | "arrows" | "rings"
  >;
  /** Left out in a test: it would give away how the player is doing. */
  evaluation?: Evaluation;
  actions?: BoardControlBarProps["actions"];
  /** Fewer of them, where the bar is narrow. */
  phoneActions?: BoardControlBarProps["actions"];
  /** Above the cards on a computer, an icon in the header on a phone. */
  onStartAgain?: () => void;
  /** Between the black card and the list of moves. */
  children: ReactNode;
  /** Under the list of moves. */
  footer?: ReactNode;
}

/** The board on the left, and what there is to say about it on the right. */
export function EndgameBoard({
  position: { id, name, side },
  subtitle,
  shown,
  moves,
  board,
  evaluation,
  actions,
  phoneActions = actions,
  onStartAgain,
  children,
  footer,
}: EndgameBoardProps) {
  const router = useRouter();
  const orientation = shown.flipped ? otherSide(side) : side;
  const controls = {
    position: shown.label,
    atStart: shown.ply === 0,
    atEnd: shown.isLatest,
    ...shown.steps,
    onFlip: shown.onFlip,
  };
  return (
    <BoardLayout
      header={
        <BoardHeader
          title={name}
          subtitle={subtitle}
          backLabel={`Back to ${name}`}
          onBack={() => void router.push(routes.endgame(id))}
          actions={
            onStartAgain && (
              <span className="desktop:hidden">
                <IconButton
                  icon="refresh"
                  label="Start again"
                  onClick={onStartAgain}
                />
              </span>
            )
          }
        />
      }
      side={evaluation && <EvalBar {...evaluation} orientation={orientation} />}
      board={
        <div className="flex flex-col gap-8">
          {evaluation && (
            <div className="tablet:hidden">
              <EvalBar flat {...evaluation} orientation={orientation} />
            </div>
          )}
          <Board
            fen={shown.fen}
            game={id}
            orientation={orientation}
            lastMove={shown.last}
            label={`Board, ${shown.label}, ${nameOf(orientation)} at the bottom`}
            {...board}
          />
        </div>
      }
      controls={
        <>
          <div className="hidden tablet:block">
            <BoardControlBar {...controls} actions={actions} />
          </div>
          <div className="tablet:hidden">
            <BoardControlBar {...controls} actions={phoneActions} narrow />
          </div>
        </>
      }
      panel={
        <div className="flex flex-col gap-16 desktop:absolute desktop:-inset-8 desktop:overflow-y-auto desktop:p-8 desktop:scroll-quiet">
          <div className="mb-12 hidden h-44 shrink-0 items-center justify-end desktop:flex">
            {onStartAgain && (
              <Button
                label="Start again"
                variant="ghost"
                leadingIcon="refresh"
                onClick={onStartAgain}
              />
            )}
          </div>
          {children}
          <section
            aria-label="Moves"
            className={cx(
              "flex flex-col overflow-hidden rounded-2xl bg-surface shadow-elevation-1 desktop:min-h-moves-min desktop:flex-1",
              !moves.length && "max-desktop:hidden"
            )}
          >
            <MovesGrid
              white={side === "white" ? "You" : "White"}
              black={side === "black" ? "You" : "Black"}
              moves={moves.map(({ san }) => ({ san }))}
              ply={shown.ply}
              startsAt={{ number: 1, black: side === "black" }}
              onSelect={shown.show}
            />
          </section>
          {footer}
        </div>
      }
    />
  );
}
