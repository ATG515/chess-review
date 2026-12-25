import { Chess } from "chess.js";
import type { GameRecord } from "@/core";
import {
  getMomentId,
  getTaskId,
  type MoveInGame,
  pickSet,
  type SolvedMoments,
  type StageDetails,
  type StageSet,
} from "@/lib/stats";
import type {
  AllClearCardProps,
  MistakeCardProps,
  Square,
  StageChartProps,
} from "@/ui";
import { routes } from "@/config/routes";
import { describePractise } from "../game-words";
import { describeBlunders, nameBlunderSet } from "./describeBlunders";
import { describeOpenings, nameOpeningSet } from "./describeOpenings";
import { describeTasks, nameTask, type TaskView } from "./describeTasks";
import { STAGES } from "./stages";

/** Everything here only puts numbers from `src/lib/stats` into words. */

/** What the player has open. */
export interface StageChoice {
  /** In the opening, the side. */
  filter?: string;
  /** The way down, from `toPath`. */
  group?: string;
  /** From `getMomentId`. */
  move?: string;
}

export interface StageView {
  title: string;
  headline: { first: string; second: string };
  filters: { value: string; label: string }[];
  /** The one that is on. */
  filter?: string;
  /** Missing when there is nothing to count yet. */
  chart?: Omit<StageChartProps, "onSelect">;
  mistake?: Omit<MistakeCardProps, "onPrevious" | "onNext">;
  /** The moves before and after the open one. */
  previous?: string;
  next?: string;
  /** In place of a mistake. */
  empty: EmptyView;
  tasks: { title: string; cards: TaskView[] };
}

export type EmptyView = Omit<AllClearCardProps, "next"> & {
  /** Where there is something to practise. */
  next?: { label: string; choice: StageChoice };
};

export const describeStage = (
  details: StageDetails,
  choice: StageChoice,
  solved?: SolvedMoments
): StageView => {
  const { stage } = details;
  const chart =
    details.stage === "opening"
      ? describeOpenings(details, choice)
      : describeBlunders(details, choice);
  const { set, outOf, ...view } = chart;

  const open = pickSet(details, set, solved).map((move) => ({
    move,
    id: getMomentId(move),
  }));
  const index = Math.max(
    0,
    open.findIndex(({ id }) => id === choice.move)
  );
  const current = open.at(index);

  return {
    ...view,
    title: STAGES.find(({ id }) => id === stage)?.title ?? "",
    mistake: current && {
      ...describeMistake(current.move),
      title: nameSet(details, set),
      number: index + 1,
      of: open.length,
      pickedFrom: outOf > open.length ? outOf : undefined,
      practise: {
        label: describePractise(open.length),
        href: routes.practiceSet(stage, set),
      },
    },
    previous: open[index - 1]?.id,
    next: open[index + 1]?.id,
    tasks: describeTasks(details),
  };
};

/** What a set of moves is called while it is being practised. */
export const describeSet = (details: StageDetails, set: StageSet): string => {
  const task = details.tasks.find((known) => getTaskId(known) === set.task);
  return task ? nameTask(task) : nameSet(details, set);
};

/** The part of a stage's screen that depends on what its chart counts. */
export type ChartView = Pick<
  StageView,
  "headline" | "filters" | "filter" | "chart" | "empty"
> & {
  /** What is open beside the chart. */
  set: StageSet;
  /** How many it holds, before the best are picked. */
  outOf: number;
};

/** "17 of 25 blunders came" */
export const countOf = (
  count: number,
  all: number,
  what: string,
  of: string
) => {
  if (all === 1) return `Your only ${what} came`;
  return count === all
    ? `All ${all} ${what}s came`
    : `${count} ${of} ${all} ${what}s came`;
};

const nameSet = (details: StageDetails, set: StageSet): string =>
  details.stage === "opening"
    ? nameOpeningSet(details, set)
    : nameBlunderSet(details, set);

const describeMistake = (
  move: MoveInGame
): Pick<
  MistakeCardProps,
  "fen" | "side" | "played" | "threat" | "text" | "source" | "gameHref"
> => {
  const { game, fault, fen } = move;
  const board = new Chess(fen);
  const { from, to } = board.move(move.move);
  const reply = fault?.reply;
  // Any other reply doesn't show what went wrong.
  const threat =
    reply &&
    (fault.cause === "left-something-to-take" ||
      fault.cause === "walked-into-tactic")
      ? {
          from: reply.from as Square,
          to: reply.to as Square,
          takes: reply.takes !== undefined,
        }
      : undefined;
  return {
    fen: board.fen(),
    side: game.userSide ?? "white",
    played: threat ? undefined : { from: from as Square, to: to as Square },
    threat,
    text: describeFault(move),
    source: `Move ${move.moveNumber} against ${opponentOf(game).name}`,
    gameHref: routes.game(game.id, move.ply),
  };
};

/** Never gives the better move away: the player can practise it. */
const describeFault = ({ move, fault }: MoveInGame): string => {
  const reply = fault?.reply;
  switch (fault?.cause) {
    case "left-something-to-take":
      if (!reply?.takes) return `${move} left something to be taken.`;
      return reply.takes.piece === "pawn"
        ? `${move} left your ${reply.to} pawn to the ${reply.piece}.`
        : `${move} lost your ${reply.takes.piece} to the ${reply.piece}.`;
    case "walked-into-tactic":
      return reply?.isCheck
        ? `${move} allowed a strong check.`
        : `${move} walked into a tactic.`;
    case "missed-winning-material":
      return `${move} missed a winning chance.`;
    default:
      return `${move} weakened your position.`;
  }
};

const opponentOf = (game: GameRecord) =>
  game.userSide === "black" ? game.white : game.black;
