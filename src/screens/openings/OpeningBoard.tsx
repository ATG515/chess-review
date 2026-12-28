import type { ReactNode } from "react";
import { useRouter } from "next/router";
import {
  Board,
  BoardActions,
  BoardControlBar,
  BoardHeader,
  BoardLayout,
  type BoardProps,
  Button,
  EvalBar,
  type EvalBarProps,
  IconButton,
  type IconName,
  MoveStrip,
} from "@/ui";
import { cx } from "../cx";
import { useBoardKeys } from "../useBoardKeys";
import { labelOf, nameOf } from "./course";

export interface OpeningBoardProps {
  title: string;
  subtitle: string;
  back: { label: string; href: string };
  /** Other places to go. Icons on a phone, words on a computer. */
  links: {
    label: string;
    icon: IconName;
    href: string;
    onClick?: () => void;
  }[];
  board: Omit<BoardProps, "label">;
  /** Who is ahead, beside the board. From tablet up. */
  evaluation?: Pick<EvalBarProps, "score" | "whiteWinChance">;
  /** The moves that led to the board, from the start of the game. */
  moves: string[];
  /** How many of them are on the board. */
  ply: number;
  onStep: (ply: number) => void;
  onFlip: () => void;
  /** Beside the arrows: "Back to 4…Nf6". */
  action?: { label: string; onSelect: () => void };
  /** Fills the height of the board, so the last card can scroll inside it. */
  fill?: boolean;
  children: ReactNode;
}

/** The board on the left, and the cards that explain it on the right. */
export function OpeningBoard({
  title,
  subtitle,
  back,
  links,
  board,
  evaluation,
  moves,
  ply,
  onStep,
  onFlip,
  action,
  fill = false,
  children,
}: OpeningBoardProps) {
  const router = useRouter();
  const position = ply ? labelOf(ply - 1, moves[ply - 1]) : "Start";
  const steps = {
    onFirst: () => onStep(0),
    onPrevious: () => onStep(Math.max(ply - 1, 0)),
    onNext: () => onStep(Math.min(ply + 1, moves.length)),
    onLast: () => onStep(moves.length),
  };
  useBoardKeys({
    ArrowLeft: steps.onPrevious,
    ArrowRight: steps.onNext,
    Home: steps.onFirst,
    End: steps.onLast,
    f: onFlip,
  });
  const actions = action && [action];

  return (
    <BoardLayout
      header={
        <BoardHeader
          title={title}
          subtitle={subtitle}
          backLabel={back.label}
          onBack={() => void router.push(back.href)}
          actions={
            <div className="flex desktop:hidden">
              {links.map(({ label, icon, href, onClick }) => (
                <IconButton
                  key={label}
                  icon={icon}
                  label={label}
                  onClick={() => {
                    onClick?.();
                    void router.push(href);
                  }}
                />
              ))}
            </div>
          }
        />
      }
      side={
        evaluation && (
          <EvalBar {...evaluation} orientation={board.orientation} />
        )
      }
      board={
        <Board
          {...board}
          label={`Board, ${position}, ${nameOf(board.orientation ?? "white")} at the bottom`}
        />
      }
      controls={
        <>
          <div className="hidden tablet:block">
            <BoardControlBar
              position={position}
              atStart={ply === 0}
              atEnd={ply === moves.length}
              {...steps}
              onFlip={onFlip}
              actions={actions}
            />
          </div>
          <div className="flex flex-col gap-12 tablet:hidden">
            <MoveStrip moves={moves} ply={ply} onSelect={onStep} />
            {actions && <BoardActions actions={actions} wide />}
          </div>
        </>
      }
      panel={
        <div
          className={cx(
            "flex flex-col gap-16",
            fill &&
              "desktop:absolute desktop:-inset-8 desktop:overflow-y-auto desktop:p-8 desktop:scroll-quiet"
          )}
        >
          <div className="mb-12 hidden h-44 shrink-0 items-center justify-end gap-8 desktop:flex">
            {links.map(({ label, icon, href, onClick }) => (
              <Button
                key={label}
                label={label}
                variant="ghost"
                {...(icon === "arrow-right"
                  ? { trailingIcon: icon }
                  : { leadingIcon: icon })}
                href={href}
                onClick={onClick}
              />
            ))}
          </div>
          {children}
        </div>
      }
    />
  );
}
