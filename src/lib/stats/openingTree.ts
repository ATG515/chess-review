import type { GameId, GameRecord, Side } from "@/core";
import type { MoveInGame } from "./findings";
import type { Standing } from "./measureGame";

/** One game's opening, as far as a statistic needs it. */
export interface OpeningStart {
  side: Side;
  game: Pick<GameRecord, "id" | "moves" | "opening" | "startFen">;
  /** After move 10. */
  standing: Standing;
  /** What to practise when the player was left behind. */
  move?: MoveInGame;
}

/** What a level is split into: "1…d5", then "Caro-Kann", then "Exchange". */
export type OpeningLevel = "first-move" | "opening" | "variation";

/** Games that began alike, and what they can be split into. */
export interface OpeningNode {
  /** Unique among its siblings. */
  id: string;
  /**
   * "line" has no name of its own, so it is called by the first move that
   * tells it from its siblings. "other" holds what was too rare to show.
   */
  kind: "side" | "line" | "named" | "other";
  level: OpeningLevel;
  /** "1…d5", "Caro-Kann" or "Exchange". Empty for a side and for others. */
  name: string;
  games: number;
  standings: Record<Standing, number>;
  /**
   * The moves most of its games share, up to move 10. Missing when one of them
   * didn't start from the usual position.
   */
  line?: string[];
  /** Set when there is just one. */
  onlyGame?: GameId;
  /** From the games that left the player behind. */
  moves: MoveInGame[];
  /** Most played first, others last. Empty when there is nothing to split. */
  children: OpeningNode[];
}

const LEVELS: OpeningLevel[] = ["first-move", "opening", "variation"];
/** Move 10, which is where the opening is judged. */
const LAST_PLY = 20;
const MOST_SHOWN = 6;
/** Fewer games than this say nothing when they are split again. */
const GAMES_TO_SPLIT = 5;
const OTHER = "other";

/** Every game one side played, by first move, then opening, then variation. */
export const buildOpeningTree = (
  starts: OpeningStart[],
  side: Side
): OpeningNode => {
  const own = starts.filter((start) => start.side === side);
  return {
    ...createNode(side, "side", "first-move", "", own),
    children: split(own, 0),
  };
};

const createNode = (
  id: string,
  kind: OpeningNode["kind"],
  level: OpeningLevel,
  name: string,
  starts: OpeningStart[]
): Omit<OpeningNode, "children"> => {
  const count = (standing: Standing) =>
    starts.filter((start) => start.standing === standing).length;
  return {
    id,
    kind,
    level,
    name,
    games: starts.length,
    standings: {
      better: count("better"),
      level: count("level"),
      worse: count("worse"),
    },
    line: findLine(starts),
    onlyGame: starts.length === 1 ? starts[0].game.id : undefined,
    moves: starts.flatMap(({ move }) => move ?? []),
  };
};

const findLine = (starts: OpeningStart[]): string[] | undefined => {
  if (starts.some(({ game }) => game.startFen)) return undefined;
  const line: string[] = [];
  let left = starts.map(({ game }) => game.moves);
  while (line.length < LAST_PLY) {
    const ply = line.length;
    const counts = new Map<string, number>();
    for (const { [ply]: move } of left) {
      if (move) counts.set(move, (counts.get(move) ?? 0) + 1);
    }
    const [next] = [...counts].sort(([, a], [, b]) => b - a);
    // The first move of each side is what the opening is known by.
    if (!next || (ply >= 2 && next[1] * 2 <= starts.length)) break;
    line.push(next[0]);
    left = left.filter((moves) => moves[ply] === next[0]);
  }
  return line;
};

const split = (starts: OpeningStart[], depth: number): OpeningNode[] => {
  const level = LEVELS[depth];
  const nameless = starts.filter((start) => !readName(start, level));
  const turn = findTurn(nameless);
  const groups = new Map<string, OpeningStart[]>();
  for (const start of starts) {
    const name = readName(start, level) ?? nameMove(start.game.moves, turn);
    groups.set(name, [...(groups.get(name) ?? []), start]);
  }
  const nodes = [...groups]
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([name, group]) => ({
      node: {
        ...createNode(
          name,
          readName(group[0], level) && level !== "first-move"
            ? "named"
            : "line",
          level,
          name,
          group
        ),
        children: splitAgain(group, depth + 1),
      } satisfies OpeningNode,
      group,
    }));
  return fold(nodes, level);
};

/** A level with one thing in it would only be one more click. */
const splitAgain = (starts: OpeningStart[], depth: number): OpeningNode[] => {
  if (depth >= LEVELS.length || starts.length < GAMES_TO_SPLIT) return [];
  const nodes = split(starts, depth);
  return nodes.length === 1 ? nodes[0].children : nodes;
};

/** Puts the rarest together. They can be opened like everything else. */
const fold = (
  nodes: { node: OpeningNode; group: OpeningStart[] }[],
  level: OpeningLevel
): OpeningNode[] => {
  if (nodes.length <= MOST_SHOWN) return nodes.map(({ node }) => node);
  const rare = nodes.slice(MOST_SHOWN - 1);
  return [
    ...nodes.slice(0, MOST_SHOWN - 1).map(({ node }) => node),
    {
      ...createNode(
        OTHER,
        "other",
        level,
        "",
        rare.flatMap(({ group }) => group)
      ),
      children: fold(rare, level),
    },
  ];
};

const readName = (
  { side, game: { moves, opening } }: OpeningStart,
  level: OpeningLevel
): string | undefined => {
  switch (level) {
    case "first-move":
      return nameMove(moves, side === "white" ? 0 : 1);
    case "opening":
      return opening && getShortName(opening.family);
    case "variation":
      return opening && readVariation(opening);
  }
};

/** "Caro-Kann Defense" → "Caro-Kann": there is little room. */
export const getShortName = (family: string): string =>
  family.replace(/ (Defense|Opening|Attack|Game)$/, "");

/** "French Defense: Knight Variation Two Knights Variation" → "Knight" */
const readVariation = ({
  name,
  family,
}: NonNullable<GameRecord["opening"]>): string | undefined => {
  const [, rest = ""] = name.split(": ");
  const variation = rest.split(",")[0].split(" Variation")[0].trim();
  // "Giuoco Piano Game: Giuoco Pianissimo Variation" is the family itself.
  return variation === family ? undefined : variation || undefined;
};

/** The first ply, counted from 0, at which these games differ. */
const findTurn = (starts: OpeningStart[]): number => {
  const [first, ...rest] = starts.map(({ game }) => game.moves);
  const turn = first?.findIndex((move, ply) =>
    rest.some((moves) => moves[ply] !== move)
  );
  // A single game is called by what the player's opening was.
  return turn === undefined || turn < 0 ? 2 : turn;
};

/** "1 e4" or "1…d5" */
const nameMove = (moves: string[], ply: number): string =>
  `${Math.floor(ply / 2) + 1}${ply % 2 ? "…" : " "}${moves[ply] ?? ""}`;

/** The way down to what an address or a click asks for, as far as it exists. */
export const findOpening = (
  root: OpeningNode,
  path: string | undefined
): OpeningNode[] => {
  const trail = [root];
  for (const id of path?.split("/") ?? []) {
    const next = trail[trail.length - 1].children.find(
      (node) => node.id === id
    );
    if (!next) break;
    trail.push(next);
  }
  return trail;
};
