import { Chess } from "chess.js";
import type { GameRecord } from "@/core";
import {
  type BlunderCause,
  canPractise,
  type EndgameKind,
  getMomentId,
  getTaskId,
  type MoveInGame,
  pickSet,
  type SolvedMoments,
  type StageDetails,
  type StageItem,
  type StageSet,
  type Standing,
} from "@/lib/stats";
import type {
  AllClearCardProps,
  ChartBar,
  MistakeCardProps,
  OpeningChartProps,
  Square,
} from "@/ui";
import { routes } from "@/config/routes";
import { describePractise } from "../game-words";
import { describeOpenings, nameOpeningSet } from "./describeOpenings";
import { describeTasks, nameTask, type TaskView } from "./describeTasks";
import { STAGES } from "./stages";

/** Everything here only puts numbers from `src/lib/stats` into words. */

/**
 * What the player has open. Nothing chosen yet means the biggest bar. In the
 * opening, the filter is the side and the group is the way down.
 */
export interface StageChoice {
  filter?: string;
  group?: string;
  /** From `getMomentId`. */
  move?: string;
}

export interface StageView {
  title: string;
  headline: { first: string; second: string };
  filters: { value: string; label: string }[];
  /** The one that is on. */
  filter: string;
  /** Missing when there is nothing to count yet. */
  chart?: { bars: ChartBar[]; selected?: string };
  /** In the opening, in place of the other chart. */
  openings?: Pick<OpeningChartProps, "trail" | "bars" | "selected">;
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

export const ALL = "all";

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
    // With only a filter on, the open blunder says which bar it is from.
    chart: view.chart && {
      ...view.chart,
      selected: view.chart.selected ?? findGroup(details, current?.move),
    },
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
  "headline" | "filters" | "filter" | "chart" | "openings" | "empty"
> & {
  /** What is open beside the chart. */
  set: StageSet;
  /** How many it holds, before the best are picked. */
  outOf: number;
};

type BlunderDetails = Exclude<StageDetails, { stage: "opening" }>;

const describeBlunders = (
  details: BlunderDetails,
  choice: StageChoice
): ChartView => {
  const items: StageItem[] = details.items;
  const biggest = getBiggest(details);
  // With a filter on, all bars are gone through unless one is chosen.
  const group = choice.group ?? (choice.filter ? undefined : biggest);
  return {
    headline: describeHeadline(details, biggest),
    filters: describeFilters(details),
    filter: choice.filter ?? ALL,
    chart: items.length
      ? { bars: describeBars(details, choice.filter), selected: group }
      : undefined,
    empty: describeEmpty(details, group, choice.filter),
    set: { group, filter: choice.filter },
    outOf: items.filter(
      (item) =>
        (!group || item.group === group) &&
        (!choice.filter || item.filter === choice.filter)
    ).length,
  };
};

/** There are blunders, but the better move is not known for any of them. */
const describeEmpty = (
  details: BlunderDetails,
  group: string | undefined,
  filter: string | undefined
): EmptyView => {
  const items: StageItem[] = details.items;
  const count = items.filter(
    (item) =>
      (!group || item.group === group) && (!filter || item.filter === filter)
  ).length;
  const other = items.find(({ move }) => move && canPractise(move));
  return {
    title: nameSet(details, { group, filter }),
    note: count === 1 ? "1 blunder" : `${count} blunders`,
    isGood: !count,
    headline: count
      ? { first: "Nothing to practise", second: "from here." }
      : { first: "No blunders", second: "here." },
    text: count
      ? "No better move is known for these positions."
      : "You kept your head in these positions.",
    next: other && {
      label: "See other blunders",
      choice: { group: other.group },
    },
  };
};

const findGroup = (details: StageDetails, move: MoveInGame | undefined) =>
  details.stage === "opening" || !move
    ? undefined
    : (details.items as StageItem[]).find((item) => item.move === move)?.group;

const getBiggest = ({ groups, items }: BlunderDetails) => {
  const count = (id: string) =>
    (items as StageItem[]).filter(({ group }) => group === id).length;
  const [first] = groups
    .map(({ id }) => ({ id, count: count(id) }))
    .sort((a, b) => b.count - a.count);
  return first?.count ? (first.id as string) : undefined;
};

const describeHeadline = (
  details: BlunderDetails,
  biggest: string | undefined
): StageView["headline"] => {
  const items: StageItem[] = details.items;
  const all = items.length;
  const inGroups = (...ids: (string | undefined)[]) =>
    items.filter(({ group }) => ids.includes(group)).length;

  if (!biggest) {
    return details.groups.some(({ moves }) => moves)
      ? { first: "No blunders here.", second: "Keep it that way." }
      : { first: "None of your games", second: "got this far yet." };
  }
  if (details.stage === "middlegame") {
    return {
      first: countOf(inGroups(biggest), all, "blunder", "of"),
      second: {
        better: "when you were ahead.",
        level: "when it was level.",
        worse: "when you were behind.",
      }[biggest as Standing],
    };
  }
  const withoutQueens = inGroups("rooks", "minor-pieces");
  return 2 * withoutQueens >= all
    ? {
        first: countOf(withoutQueens, all, "blunder", "of"),
        second: "after the queens came off.",
      }
    : {
        first: countOf(all - withoutQueens, all, "blunder", "of"),
        second: "with the queens still on.",
      };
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

const CAUSES: Record<BlunderCause, { full: string; short: string }> = {
  "left-something-to-take": {
    full: "Left something to be taken",
    short: "Left something",
  },
  "weakened-position": { full: "Weakened your position", short: "Weakened" },
  "walked-into-tactic": { full: "Walked into a tactic", short: "Tactic" },
  "missed-winning-material": {
    full: "Missed winning material",
    short: "Missed a win",
  },
};

const STANDINGS: Record<Standing, { full: string; short: string }> = {
  better: { full: "You were ahead", short: "Ahead" },
  level: { full: "It was level", short: "Level" },
  worse: { full: "You were behind", short: "Behind" },
};

const ENDGAMES: Record<EndgameKind, { full: string; short: string }> = {
  rooks: { full: "Rook endings", short: "Rooks" },
  "minor-pieces": {
    full: "Knights, bishops and pawns",
    short: "Minor pieces",
  },
  queens: { full: "Queens still on", short: "Queens on" },
};

const nameGroup = (stage: BlunderDetails["stage"], id: string) =>
  stage === "middlegame"
    ? STANDINGS[id as Standing]
    : ENDGAMES[id as EndgameKind];

const nameFilter = (stage: BlunderDetails["stage"], id: string) =>
  stage === "middlegame"
    ? CAUSES[id as BlunderCause]
    : // Short enough as it is.
      { ...STANDINGS[id as Standing], short: STANDINGS[id as Standing]?.full };

const nameSet = (
  details: StageDetails,
  { group, filter }: StageSet
): string => {
  if (details.stage === "opening") {
    return nameOpeningSet(details, { group, filter });
  }
  // An address can hold anything.
  const known = details.groups.some(({ id }) => id === group);
  if (group && known) return nameGroup(details.stage, group).full;
  return (
    (filter && nameFilter(details.stage, filter)?.full) || "Moves to practise"
  );
};

/** Not worth showing for one kind only. */
const describeFilters = ({ stage, items }: BlunderDetails) => {
  const counts = new Map<string, number>();
  for (const { filter } of items) {
    counts.set(filter, (counts.get(filter) ?? 0) + 1);
  }
  if (counts.size < 2) return [];
  const order = Object.keys(stage === "endgame" ? STANDINGS : CAUSES);
  const found = [...counts].sort(([a, countA], [b, countB]) =>
    stage === "middlegame"
      ? countB - countA || order.indexOf(a) - order.indexOf(b)
      : order.indexOf(a) - order.indexOf(b)
  );
  return [
    { value: ALL, label: `All ${items.length}` },
    ...found.map(([value, count]) => ({
      value,
      label: `${nameFilter(stage, value).short} ${count}`,
    })),
  ];
};

const describeBars = (
  { stage, groups, items }: BlunderDetails,
  filter: string | undefined
): ChartBar[] =>
  groups.map(({ id }) => {
    const shown = (items as StageItem[]).filter(
      (item) => item.group === id && (!filter || item.filter === filter)
    );
    const { full, short } = nameGroup(stage, id);
    return {
      id,
      value: shown.length,
      label: full,
      shortLabel: short,
      disabled: !shown.some(({ move }) => move),
    };
  });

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
