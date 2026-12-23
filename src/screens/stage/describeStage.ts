import { Chess } from "chess.js";
import type { GameRecord } from "@/core";
import {
  type BlunderCause,
  type EndgameKind,
  getTaskId,
  type MoveInGame,
  type OpeningKind,
  type StageDetails,
  type StageItem,
  type StageSet,
  type Standing,
} from "@/lib/stats";
import type { ChartBar, MistakeCardProps, Square } from "@/ui";
import { routes } from "@/config/routes";
import { describeTasks, nameTask, type TaskView } from "./describeTasks";
import { STAGES } from "./stages";

/** Everything here only puts numbers from `src/lib/stats` into words. */

/** What the player has open. Nothing chosen yet means the biggest bar. */
export interface StageChoice {
  filter?: string;
  group?: string;
  /** From `getMoveId`. */
  move?: string;
}

export interface StageView {
  title: string;
  headline: { first: string; second: string };
  filters: { value: string; label: string }[];
  /** Missing when there is nothing to count yet. */
  chart?: {
    bars: ChartBar[];
    selected?: string;
    selectedBlock?: string;
    hint: string;
    shortHint?: string;
  };
  mistake?: Omit<MistakeCardProps, "onPrevious" | "onNext">;
  /** The moves before and after the open one. */
  previous?: string;
  next?: string;
  /** In place of a mistake. */
  empty: string;
  tasks: { title: string; cards: TaskView[] };
}

export const ALL = "all";

export const getMoveId = ({ game, ply }: MoveInGame) => `${game.id} ${ply}`;

export const describeStage = (
  details: StageDetails,
  choice: StageChoice
): StageView => {
  const { stage } = details;
  const items: StageItem[] = details.items;
  const bad = items.filter(({ isBad }) => isBad);
  const biggest = getBiggest(details, bad);
  // With a filter on, all bars are gone through unless one is chosen.
  const group = choice.group ?? (choice.filter ? undefined : biggest);
  const set: StageSet = { group, filter: choice.filter };

  const open = bad.flatMap((item) =>
    item.move &&
    (!group || item.group === group) &&
    (!choice.filter || item.filter === choice.filter)
      ? [{ group: item.group, move: item.move, id: getMoveId(item.move) }]
      : []
  );
  const index = Math.max(
    0,
    open.findIndex(({ id }) => id === choice.move)
  );
  const current = open.at(index);
  const selected = group ?? current?.group;

  return {
    title: STAGES.find(({ id }) => id === stage)?.title ?? "",
    headline: describeHeadline(details, bad, biggest),
    filters: describeFilters(details),
    chart: items.length
      ? {
          bars: describeBars(details, choice.filter, selected),
          selected,
          selectedBlock: current?.id,
          ...HINTS[stage],
        }
      : undefined,
    mistake: current && {
      ...describeMistake(current.move),
      title: nameSet(details, set),
      number: index + 1,
      of: open.length,
      practise: {
        label:
          open.length === 1
            ? "Practise this move"
            : open.length === 2
              ? "Practise both"
              : `Practise all ${open.length}`,
        href: routes.practiceSet(stage, set),
      },
    },
    previous: open[index - 1]?.id,
    next: open[index + 1]?.id,
    empty: describeEmpty(details, set),
    tasks: describeTasks(details),
  };
};

/** What a set of moves is called while it is being practised. */
export const describeSet = (details: StageDetails, set: StageSet): string => {
  const task = details.tasks.find((known) => getTaskId(known) === set.task);
  return task ? nameTask(task) : nameSet(details, set);
};

const HINTS = {
  opening: {
    hint: "One block is one game. Red games left you behind after move 10.",
  },
  middlegame: {
    hint: "Click a bar to go through its blunders, or one block to open it.",
    shortHint: "Tap a bar to go through its blunders.",
  },
  endgame: {
    hint: "Click a bar to go through its blunders, or one block to open it.",
    shortHint: "Tap a bar to go through its blunders.",
  },
};

const getBiggest = ({ groups }: StageDetails, bad: StageItem[]) => {
  const count = (id: string) => bad.filter(({ group }) => group === id).length;
  const [first] = [...groups]
    .map(({ id }) => ({ id, count: count(id) }))
    .sort((a, b) => b.count - a.count);
  return first?.count ? (first.id as string) : undefined;
};

const describeHeadline = (
  details: StageDetails,
  bad: StageItem[],
  biggest: string | undefined
): StageView["headline"] => {
  const all = bad.length;
  const inGroups = (...ids: (string | undefined)[]) =>
    bad.filter(({ group }) => ids.includes(group)).length;

  if (details.stage === "opening") {
    if (!details.items.length) {
      return { first: "No openings to show", second: "just yet." };
    }
    if (!biggest) {
      return { first: "You start level or better", second: "in every game." };
    }
    const top = inGroups(biggest);
    if (top === 1 && all > 1) {
      return {
        first: `Your ${all} bad starts came`,
        second: "from different openings.",
      };
    }
    return {
      first: countOf(top, all, "bad start", "of your"),
      second:
        biggest === "other"
          ? "from other openings."
          : `from ${nameOpening(biggest as OpeningKind)}.`,
    };
  }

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
const countOf = (count: number, all: number, what: string, of: string) => {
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

/** "1 e4" or "1…d5" */
const nameOpening = (kind: OpeningKind): string => {
  const [side, move] = kind.split(" ");
  return side === "white" ? `1 ${move}` : `1…${move}`;
};

const nameGroup = (
  stage: StageDetails["stage"],
  id: string
): { full: string; short: string } => {
  if (stage === "middlegame") return STANDINGS[id as Standing];
  if (stage === "endgame") return ENDGAMES[id as EndgameKind];
  if (id === "other") return { full: "Other openings", short: "Other" };
  const name = nameOpening(id as OpeningKind);
  return { full: name, short: name };
};

const nameFilter = (
  stage: StageDetails["stage"],
  id: string
): { full: string; short: string } => {
  if (stage === "middlegame") return CAUSES[id as BlunderCause];
  if (stage === "endgame") {
    const { full } = STANDINGS[id as Standing];
    return { full, short: full };
  }
  return id === "white"
    ? { full: "Behind as White", short: "White" }
    : { full: "Behind as Black", short: "Black" };
};

const nameSet = (
  { stage, groups }: StageDetails,
  { group, filter }: StageSet
): string => {
  // An address can hold anything.
  const known = groups.some(({ id }) => id === group);
  if (group && known) {
    const { full } = nameGroup(stage, group);
    if (stage !== "opening") return full;
    return group === "other"
      ? "Behind in other openings"
      : `Behind after ${full}`;
  }
  return (filter && nameFilter(stage, filter)?.full) || "Moves to practise";
};

/** Not worth showing for one kind only. */
const describeFilters = ({ stage, items }: StageDetails) => {
  const counts = new Map<string, number>();
  for (const { filter } of items) {
    counts.set(filter, (counts.get(filter) ?? 0) + 1);
  }
  if (counts.size < 2) return [];
  const order = Object.keys(
    stage === "opening"
      ? { white: 0, black: 0 }
      : stage === "endgame"
        ? STANDINGS
        : CAUSES
  );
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
  details: StageDetails,
  filter: string | undefined,
  selected: string | undefined
): ChartBar[] => {
  const { stage } = details;
  const groups: { id: string; moves?: number }[] = details.groups;
  return groups.flatMap(({ id, moves = 0 }): ChartBar[] => {
    const own = (details.items as StageItem[]).filter(
      ({ group }) => group === id
    );
    const shown = own.filter((item) => !filter || item.filter === filter);
    const bad = shown.filter(({ isBad }) => isBad).length;
    const { full, short } = nameGroup(stage, id);
    const base = {
      id,
      label: full,
      shortLabel: short,
      disabled: !shown.some(({ move }) => move),
      blocks: shown.map(({ isBad, move }, index) => ({
        id: move ? getMoveId(move) : `${id} ${index}`,
        tone:
          isBad && (stage === "opening" || id === selected)
            ? ("coral" as const)
            : ("quiet" as const),
      })),
    };
    if (stage === "opening") {
      if (!shown.length) return [];
      const all = shown.length;
      return [
        {
          ...base,
          value: `${bad}/${all}`,
          shortValue: String(bad),
          note: bad ? `Behind in ${bad} of ${all}` : "Never behind",
          shortNote: `of ${all} behind`,
        },
      ];
    }
    return [
      {
        ...base,
        value: String(bad),
        ...(filter
          ? {
              note: `of ${own.length} ${own.length === 1 ? "blunder" : "blunders"}`,
            }
          : describeRate(bad, moves)),
      },
    ];
  });
};

const describeRate = (blunders: number, moves: number) => {
  const inMoves = `in ${moves} ${moves === 1 ? "move" : "moves"}`;
  if (!blunders)
    return { note: `None ${inMoves}`, shortNote: `None ${inMoves}` };
  if (blunders === 1) {
    return { note: `One ${inMoves}`, shortNote: `1 ${inMoves}` };
  }
  const every = Math.round(moves / blunders);
  if (every < 2) return { note: "Nearly every move" };
  return {
    note: `One every ${every} moves`,
    shortNote: `Every ${every} moves`,
  };
};

const describeEmpty = (
  { stage }: StageDetails,
  { filter }: StageSet
): string => {
  if (stage !== "opening") return "No blunders to go through.";
  return filter
    ? `You were never behind as ${filter === "white" ? "White" : "Black"}.`
    : "You were never behind after move 10.";
};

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
