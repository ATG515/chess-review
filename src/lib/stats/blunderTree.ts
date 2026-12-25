import { Chess, type Square } from "chess.js";
import type { BlunderCause } from "./blunderCause";
import type { Fault } from "./fault";
import type { MoveInGame } from "./findings";
import {
  getDrop,
  getStanding,
  type MovedPiece,
  type Stage,
  type Standing,
} from "./measureGame";
import { pieceOf } from "./pieces";
import { canPractise } from "./pickMoments";
import type { TreeNode } from "./tree";

export type EndgameKind = "rooks" | "minor-pieces" | "queens";

type HowTaken = NonNullable<NonNullable<Fault["reply"]>["takes"]>["was"];

/** What the blunders in one bar have in common. */
export type BlunderGroup =
  | { kind: "all" }
  | { kind: "cause"; cause: BlunderCause }
  | { kind: "ending"; ending: EndgameKind }
  /** How the piece that was left came to be under attack. */
  | { kind: "taken"; was: HowTaken }
  /** The piece that was lost, that the opponent's tactic came from, that would
   * have won material, or that was moved. */
  | { kind: "lost" | "attacker" | "winner" | "moved"; piece: MovedPiece };

/** Blunders of one kind, and what they can be split into. */
export interface BlunderNode extends TreeNode<BlunderNode> {
  group: BlunderGroup;
  count: number;
  /** How the player stood just before each blunder. */
  standings: Record<Standing, number>;
  /** The ones with a better move to find, costliest first. */
  moves: MoveInGame[];
}

/** Fewer than this say nothing when they are split again. */
const BLUNDERS_TO_SPLIT = 3;

/** Every blunder of a stage by its reason, then by what was behind it. */
export const buildBlunderTree = (
  blunders: MoveInGame[],
  stage: Exclude<Stage, "opening">
): BlunderNode => ({
  ...createNode({ kind: "all" }, blunders),
  children: split(blunders, [
    byCause,
    ...(stage === "endgame" ? [byEnding] : []),
    byDetail,
    byLostPiece,
  ]),
});

/** Undefined when the engine's lines don't say. */
type Splitter = (move: MoveInGame) => BlunderGroup | undefined;

const causeOf = ({ fault }: MoveInGame): BlunderCause =>
  fault?.cause ?? "weakened-position";

const byCause: Splitter = (move) => ({ kind: "cause", cause: causeOf(move) });

const byEnding: Splitter = ({ fen }) => ({
  kind: "ending",
  ending: getEndgameKind(fen),
});

const byDetail: Splitter = (move) => {
  const reply = move.fault?.reply;
  switch (causeOf(move)) {
    case "left-something-to-take":
      return reply?.takes && { kind: "taken", was: reply.takes.was };
    case "walked-into-tactic":
      return reply && { kind: "attacker", piece: reply.piece };
    case "missed-winning-material": {
      const piece = getBestPiece(move);
      return piece && { kind: "winner", piece };
    }
    case "weakened-position":
      return { kind: "moved", piece: move.piece };
  }
};

const byLostPiece: Splitter = (move) => {
  const takes = move.fault?.reply?.takes;
  return causeOf(move) === "left-something-to-take" && takes
    ? { kind: "lost", piece: takes.piece }
    : undefined;
};

const getBestPiece = ({ fen, bestMove }: MoveInGame) => {
  const from = bestMove?.slice(0, 2) as Square | undefined;
  const piece = from && new Chess(fen).get(from);
  return piece ? pieceOf(piece.type) : undefined;
};

export const getEndgameKind = (fen: string): EndgameKind => {
  const [pieces] = fen.split(" ");
  if (/q/i.test(pieces)) return "queens";
  return /r/i.test(pieces) ? "rooks" : "minor-pieces";
};

const createNode = (
  group: BlunderGroup,
  blunders: MoveInGame[]
): Omit<BlunderNode, "children"> => {
  const count = (standing: Standing) =>
    blunders.filter(
      ({ winChanceBefore }) => getStanding(winChanceBefore) === standing
    ).length;
  return {
    id: getId(group),
    group,
    count: blunders.length,
    standings: {
      better: count("better"),
      level: count("level"),
      worse: count("worse"),
    },
    moves: blunders.filter(canPractise).sort((a, b) => getDrop(b) - getDrop(a)),
  };
};

const getId = (group: BlunderGroup): string => {
  switch (group.kind) {
    case "all":
      return "all";
    case "cause":
      return group.cause;
    case "ending":
      return group.ending;
    case "taken":
      return group.was;
    default:
      return group.piece;
  }
};

/** Most blunders first. */
const split = (
  blunders: MoveInGame[],
  [splitter, ...deeper]: Splitter[]
): BlunderNode[] => {
  const found = new Map<string, { group: BlunderGroup; moves: MoveInGame[] }>();
  for (const move of blunders) {
    const group = splitter(move);
    if (!group) return [];
    const id = getId(group);
    const known = found.get(id) ?? { group, moves: [] };
    known.moves.push(move);
    found.set(id, known);
  }
  return [...found.values()]
    .sort((a, b) => b.moves.length - a.moves.length)
    .map(({ group, moves }) => ({
      ...createNode(group, moves),
      children: splitAgain(moves, deeper),
    }));
};

/** A level with one thing in it would only be one more click. */
const splitAgain = (
  blunders: MoveInGame[],
  splitters: Splitter[]
): BlunderNode[] => {
  if (!splitters.length || blunders.length < BLUNDERS_TO_SPLIT) return [];
  const nodes = split(blunders, splitters);
  return nodes.length === 1 ? nodes[0].children : nodes;
};
