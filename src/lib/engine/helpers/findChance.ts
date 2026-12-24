import { Chess, type Square } from "chess.js";
import type { GameRecord, Side } from "@/core";
import { getFreeMaterial, isSacrifice } from "./sacrifice";

/** How strong each player is, on Lichess's rating scale. */
export type Levels = Partial<Record<Side, number>>;

/** Where Chess.com's ratings and Lichess's meet. */
const SAME_ON_BOTH = 2500;
/** How far Chess.com's lowest ratings are below Lichess's. */
const GAP_AT_THE_BOTTOM = 400;

/**
 * Both players' ratings on one scale. Lichess's are higher, by 300 to 400
 * points for new players and hardly at all for masters.
 */
export const getLevels = ({
  source,
  white,
  black,
}: Pick<GameRecord, "source" | "white" | "black">): Levels => {
  const toLevel = (rating: number | undefined) =>
    rating === undefined || source === "lichess"
      ? rating
      : rating +
        GAP_AT_THE_BOTTOM * Math.max(0, 1 - Math.max(0, rating) / SAME_ON_BOTH);
  return { white: toLevel(white.rating), black: toLevel(black.rating) };
};

/**
 * What makes the only good move easier to find, or harder. These are fitted to
 * 4,516 such moves in rated Lichess games. A quarter of those were kept aside
 * as a check: where this said 24%, 22% were played, and where it said 81%, 80%.
 */
const WEIGHTS = {
  always: -0.74,
  level: 0.35,
  gap: 0.27,
  slip: -0.14,
  sacrifice: -1.24,
  capture: 0.71,
  freeMaterial: 0.43,
  check: 0.28,
  attacked: 0.35,
  inCheck: -0.51,
  choices: -0.51,
};
/** The levels in those games. Beyond them, the nearest one counts. */
const LOWEST_LEVEL = 800;
const HIGHEST_LEVEL = 2500;
/** Win chance beyond this makes no more difference. */
const MOST = 50;

/**
 * How likely a player of this level is to find the only good move, from 0 to 1.
 */
export const getFindChance = (
  fen: string,
  move: string,
  level: number,
  /** How much better it is than the next move, in win chance. */
  gap: number,
  /** What the other side's last move gave away, in win chance. */
  slip: number
): number => {
  const board = new Chess(fen);
  const enemy = board.turn() === "w" ? "b" : "w";
  const from = move.slice(0, 2) as Square;
  const clamp = (value: number, low: number, high: number) =>
    Math.min(high, Math.max(low, value));

  const isAttacked = board.isAttacked(from, enemy);
  const inCheck = board.inCheck();
  const choices = board.moves().length;
  const { captured } = board.move(move);
  const sum =
    WEIGHTS.always +
    WEIGHTS.level * ((clamp(level, LOWEST_LEVEL, HIGHEST_LEVEL) - 1500) / 500) +
    WEIGHTS.gap * (clamp(gap, 0, MOST) / 10) +
    WEIGHTS.slip * (clamp(slip, 0, MOST) / 10) +
    WEIGHTS.sacrifice * Number(isSacrifice(fen, move)) +
    WEIGHTS.capture * Number(captured !== undefined) +
    WEIGHTS.freeMaterial * Number(getFreeMaterial(fen, move) > 1) +
    WEIGHTS.check * Number(board.inCheck()) +
    WEIGHTS.attacked * Number(isAttacked) +
    WEIGHTS.inCheck * Number(inCheck) +
    WEIGHTS.choices * Math.log(choices / 30);
  return 1 / (1 + Math.exp(-sum));
};
