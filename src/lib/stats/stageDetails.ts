import type { GameId, GameRecord, Side } from "@/core";
import type { BlunderCause } from "./blunderCause";
import type { MoveInGame } from "./findings";
import { type CheckedGame, GAMES_NEEDED, getCheckedGames } from "./home";
import {
  type GameMeasures,
  getDrop,
  getStanding,
  type MovedPiece,
  type Stage,
  type Standing,
} from "./measureGame";

export type EndgameKind = "rooks" | "minor-pieces" | "queens";

/** An opening by the player's own first move, such as "white e4". */
export type OpeningKind = `${Side} ${string}` | "other";

/** One block in the chart: a blunder, or in the opening a game. */
export interface StageItem<
  Group extends string = string,
  Filter extends string = string,
> {
  group: Group;
  filter: Filter;
  /** False for a game that left the opening level or better. */
  isBad: boolean;
  /** What the player can practise. Rarely, a bad start has no move to blame. */
  move?: MoveInGame;
}

/** Everything the screen about one stage counts. The words belong to it. */
export type StageDetails = {
  tasks: StageTask[];
} & (
  | {
      stage: "opening";
      items: StageItem<OpeningKind, Side>[];
      /** In the order of the chart, the one with most bad starts first. */
      groups: { id: OpeningKind }[];
    }
  | {
      stage: "middlegame";
      items: StageItem<Standing, BlunderCause>[];
      /** With how many moves the player made in each. */
      groups: { id: Standing; moves: number }[];
    }
  | {
      stage: "endgame";
      items: StageItem<EndgameKind, Standing>[];
      groups: { id: EndgameKind; moves: number }[];
    }
);

/** Something to work on, with the moves to practise it on. */
export type StageTask = {
  /** Costliest first. Their number is the count to show. */
  moves: MoveInGame[];
  /** What they are counted out of. */
  of: number;
} & (
  | /** Took a loss that was already on the board. */
    { kind: "already-attacked" }
  | { kind: "moved-into-attack" }
  /** The one or two pieces that could take most of what was left. */
  | { kind: "takers"; pieces: MovedPiece[] }
  /** The opponent blundered, and the answer was a mistake or a blunder. */
  | { kind: "missed-chances" }
  /** Games with the same first moves that left the player behind. */
  | { kind: "first-moves"; side: Side; own: string; theirs: string }
  /** Opening blunders from move 6 on, or before it. */
  | { kind: "late-blunders" | "early-blunders" }
  /** Endgame blunders the opponent answers with a check. */
  | { kind: "allowed-check"; byRooks: boolean }
  /** Endgames lost after being better in them. */
  | { kind: "lost-from-ahead" }
  | { kind: "cause"; cause: Exclude<BlunderCause, "left-something-to-take"> }
);

export type StageTaskKind = StageTask["kind"];

const TASKS_SHOWN = 3;
const MOVES_NEEDED = 2;
const OPENINGS_SHOWN = 3;
/** The first moves people know by heart. */
const EARLY_MOVES = 5;
/** Two pieces have to explain this share to be worth naming. */
const MOST = 2 / 3;

/** Undefined until enough games are checked for patterns, as on Home. */
export const getStageDetails = (
  stage: Stage,
  allGames: GameRecord[],
  measures: ReadonlyMap<GameId, GameMeasures>
): StageDetails | undefined => {
  const { checked } = getCheckedGames(allGames, measures);
  if (checked.length < GAMES_NEEDED) return undefined;
  switch (stage) {
    case "opening":
      return getOpening(checked);
    case "middlegame":
      return getMiddlegame(checked);
    case "endgame":
      return getEndgame(checked);
  }
};

const getOpening = (checked: CheckedGame[]): StageDetails => {
  const moves = getMoves(checked, "opening");
  const blunders = moves.filter(isBlunder);
  const starts = checked
    .filter(({ measures }) => measures.afterMove10 !== "over-early")
    .flatMap((item) => {
      const side = item.game.userSide ?? "white";
      const { moves: played } = item.game;
      const own = played[side === "white" ? 0 : 1];
      const theirs = side === "white" ? played[1] : getWhiteSetup(played);
      const isBad = item.measures.afterMove10 === "worse";
      const move = isBad ? getCostliest(item, "opening") : undefined;
      return [{ side, own, theirs, isBad, move }];
    });

  const kinds = groupBy(starts, ({ side, own }) => `${side} ${own}` as const)
    .map(([id, group]) => ({
      id,
      games: group.length,
      behind: group.filter(({ isBad }) => isBad).length,
    }))
    .sort((a, b) => b.behind - a.behind || b.games - a.games);
  // "Other openings" for a single one would only hide its name.
  const named =
    kinds.length > OPENINGS_SHOWN + 1 ? kinds.slice(0, OPENINGS_SHOWN) : kinds;
  const names = new Set<OpeningKind>(named.map(({ id }) => id));

  const items = starts.map(({ side, own, isBad, move }) => ({
    group: names.has(`${side} ${own}`)
      ? (`${side} ${own}` as const)
      : ("other" as const),
    filter: side,
    isBad,
    move,
  }));

  const late = blunders.filter(({ moveNumber }) => moveNumber > EARLY_MOVES);
  const early = blunders.filter(({ moveNumber }) => moveNumber <= EARLY_MOVES);
  const isLate = late.length >= early.length;

  return {
    stage: "opening",
    items: sortItems(items),
    groups: [
      ...named.map(({ id }) => ({ id })),
      ...(named.length < kinds.length ? [{ id: "other" as const }] : []),
    ],
    tasks: pickTasks([
      ...groupBy(starts, ({ side, own, theirs }) => [side, own, theirs].join())
        .map(([, group]): StageTask => ({
          kind: "first-moves",
          side: group[0].side,
          own: group[0].own,
          theirs: group[0].theirs,
          moves: group.flatMap(({ move }) => move ?? []),
          of: group.length,
        }))
        .sort((a, b) => b.moves.length - a.moves.length)
        .slice(0, 1),
      getMissedChances(moves),
      {
        kind: isLate ? "late-blunders" : "early-blunders",
        moves: isLate ? late : early,
        of: blunders.length,
      },
      ...getCauses(blunders),
    ]),
  };
};

/** "d4" for 1 Nf3 d5 2 d4 too: people prepare for the setup, not the order. */
const getWhiteSetup = (moves: string[]): string =>
  [moves[0], moves[2], moves[4]].find((move) => /^[de]4$/.test(move ?? "")) ??
  moves[0];

const getMiddlegame = (checked: CheckedGame[]): StageDetails => {
  const moves = getMoves(checked, "middlegame");
  const blunders = moves.filter(isBlunder);
  const standingOf = ({ winChanceBefore }: MoveInGame) =>
    getStanding(winChanceBefore);

  return {
    stage: "middlegame",
    items: sortItems(
      blunders.map((move) => ({
        group: standingOf(move),
        filter: move.fault?.cause ?? "weakened-position",
        isBad: true,
        move: canPractise(move) ? move : undefined,
      }))
    ),
    groups: (["better", "level", "worse"] as const).map((id) => ({
      id,
      moves: moves.filter((move) => standingOf(move) === id).length,
    })),
    tasks: pickTasks([
      ...getTakingTasks(blunders),
      getMissedChances(moves),
      ...getCauses(blunders),
    ]),
  };
};

const getEndgame = (checked: CheckedGame[]): StageDetails => {
  const moves = getMoves(checked, "endgame");
  const blunders = moves.filter(isBlunder);
  const lost = checked.filter(
    ({ outcome, measures }) =>
      outcome === "loss" &&
      measures.moves.some(
        ({ stage, winChanceBefore }) =>
          stage === "endgame" && getStanding(winChanceBefore) === "better"
      )
  );

  return {
    stage: "endgame",
    items: sortItems(
      blunders.map((move) => ({
        group: getEndgameKind(move.fen),
        filter: getStanding(move.winChanceBefore),
        isBad: true,
        move: canPractise(move) ? move : undefined,
      }))
    ),
    groups: (["rooks", "minor-pieces", "queens"] as const)
      .map((id) => ({
        id,
        moves: moves.filter(({ fen }) => getEndgameKind(fen) === id).length,
      }))
      .filter(({ moves: played }) => played),
    tasks: pickTasks([
      getChecks(blunders),
      {
        kind: "lost-from-ahead",
        moves: lost.flatMap((item) => getCostliest(item, "endgame") ?? []),
        of: lost.length,
      },
      getMissedChances(moves),
      ...getTakingTasks(blunders),
      ...getCauses(blunders),
    ]),
  };
};

const getMoves = (checked: CheckedGame[], stage: Stage): MoveInGame[] =>
  checked.flatMap(({ game, measures }) =>
    measures.moves
      .filter((move) => move.stage === stage)
      .map((move) => ({ ...move, game }))
  );

const isBlunder = ({ quality }: MoveInGame) => quality === "blunder";

/** Without a better move there is nothing to find. */
const canPractise = ({ bestMove, fault }: MoveInGame) =>
  bestMove !== undefined && fault !== undefined;

const byCost = (a: MoveInGame, b: MoveInGame) => getDrop(b) - getDrop(a);

/** The move that cost most in one stage of one game. */
const getCostliest = (item: CheckedGame, stage: Stage) =>
  getMoves([item], stage).filter(canPractise).sort(byCost)[0];

const sortItems = <Item extends StageItem>(items: Item[]): Item[] =>
  [...items].sort((a, b) => {
    if (a.move && b.move) return byCost(a.move, b.move);
    const rank = ({ isBad, move }: Item) => (move ? 2 : isBad ? 1 : 0);
    return rank(b) - rank(a);
  });

export const getEndgameKind = (fen: string): EndgameKind => {
  const [pieces] = fen.split(" ");
  if (/q/i.test(pieces)) return "queens";
  return /r/i.test(pieces) ? "rooks" : "minor-pieces";
};

const getMissedChances = (moves: MoveInGame[]): StageTask => {
  const chances = moves.filter(({ isAfterBlunder }) => isAfterBlunder);
  return {
    kind: "missed-chances",
    moves: chances.filter(
      ({ quality }) => quality === "mistake" || quality === "blunder"
    ),
    of: chances.length,
  };
};

const getTakingTasks = (blunders: MoveInGame[]): StageTask[] => {
  const left = blunders.filter(
    ({ fault }) => fault?.cause === "left-something-to-take"
  );
  const of = left.length;
  const takers = groupBy(left, ({ fault }) => fault?.reply?.piece)
    .flatMap(([piece, group]) => (piece ? [{ piece, group }] : []))
    .sort((a, b) => b.group.length - a.group.length)
    .slice(0, 2);
  const taken = takers.flatMap(({ group }) => group);
  return [
    {
      kind: "already-attacked",
      moves: left.filter(
        ({ fault }) => fault?.reply?.takes?.was === "attacked"
      ),
      of,
    },
    {
      kind: "moved-into-attack",
      moves: left.filter(({ fault }) => fault?.reply?.takes?.was === "moved"),
      of,
    },
    {
      kind: "takers",
      pieces: takers.map(({ piece }) => piece),
      moves: taken.length >= MOST * of ? taken : [],
      of,
    },
  ];
};

const getChecks = (blunders: MoveInGame[]): StageTask => {
  const checks = blunders.filter(({ fault }) => fault?.reply?.isCheck);
  const isRookEnding = ({ fen }: MoveInGame) => getEndgameKind(fen) === "rooks";
  const byRooks = checks.filter(
    (move) => isRookEnding(move) && move.fault?.reply?.piece === "rook"
  );
  return byRooks.length >= MOVES_NEEDED
    ? {
        kind: "allowed-check",
        byRooks: true,
        moves: byRooks,
        of: blunders.filter(isRookEnding).length,
      }
    : {
        kind: "allowed-check",
        byRooks: false,
        moves: checks,
        of: blunders.length,
      };
};

const getCauses = (blunders: MoveInGame[]): StageTask[] =>
  (
    [
      "walked-into-tactic",
      "missed-winning-material",
      "weakened-position",
    ] as const
  )
    .map((cause): StageTask => ({
      kind: "cause",
      cause,
      moves: blunders.filter(({ fault }) => fault?.cause === cause),
      of: blunders.length,
    }))
    .sort((a, b) => b.moves.length - a.moves.length);

/** The first ones with enough moves to practise. */
const pickTasks = (tasks: StageTask[]): StageTask[] =>
  tasks
    .map((task) => ({
      ...task,
      moves: task.moves.filter(canPractise).sort(byCost),
    }))
    .filter(({ moves }) => moves.length >= MOVES_NEEDED)
    .slice(0, TASKS_SHOWN);

const groupBy = <Item, Key>(
  items: Item[],
  getKey: (item: Item) => Key
): [Key, Item[]][] => {
  const groups = new Map<Key, Item[]>();
  for (const item of items) {
    const key = getKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups];
};

/** Part of a stage's moves, as an address can carry it. */
export interface StageSet {
  group?: string;
  filter?: string;
  /** The `getTaskId` of a task. Then the other two don't matter. */
  task?: string;
}

/** The moves in a set, costliest first. */
export const pickSet = (
  { items, tasks }: StageDetails,
  { group, filter, task }: StageSet
): MoveInGame[] =>
  task
    ? (tasks.find((known) => getTaskId(known) === task)?.moves ?? [])
    : (items as StageItem[]).flatMap((item) =>
        (!group || item.group === group) &&
        (!filter || item.filter === filter) &&
        item.move
          ? [item.move]
          : []
      );

/** Unique within a stage. */
export const getTaskId = (task: StageTask): string =>
  task.kind === "cause" ? task.cause : task.kind;
