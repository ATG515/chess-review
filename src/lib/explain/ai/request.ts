import type { EngineLine, MoveQuality } from "@/core";
import type { GameToExplain } from "../types";

/** Something a language model is asked to put into words. */
export interface WordingItem {
  /** Why the move at this ply went wrong, or the idea of the best line there. */
  kind: "move" | "line";
  ply: number;
}

/** What is sent to the server. Moves and scores only, never who played. */
export interface WordingRequest {
  startFen: string;
  uciMoves: string[];
  userSide: GameToExplain["userSide"];
  /** The engine's best line on the boards that the items are about. */
  lines: Record<number, EngineLine>;
  qualities: Record<number, MoveQuality>;
  items: WordingItem[];
}

export interface WordingResponse {
  /** By `keyOf(item)`. An item is missing when its text wasn't good enough. */
  texts: Record<string, string>;
}

export const keyOf = ({ kind, ply }: WordingItem) => `${kind}:${ply}`;

/** The biggest mistakes of a game that get their own words. */
const MOMENTS = 5;
const MAX_ITEMS = MOMENTS * 3;
/** Win chance given away, in percentage points. */
const MIN_LOSS = 10;
const MAX_LINE = 9;
const MAX_PLIES = 600;

/**
 * Asks about the biggest mistakes, the player's own first. For each: what was
 * wrong, the best line in its place, and the best line that followed.
 * Undefined when the game has none.
 */
export const toWordingRequest = (
  game: GameToExplain
): WordingRequest | undefined => {
  const { fens, uciMoves, userSide, analysis } = game;
  const isMine = (side: string) => side === userSide;
  const moments = analysis.moves
    .map((move) => ({
      ...move,
      lost: move.winChanceBefore - move.winChanceAfter,
    }))
    .filter(({ lost }) => lost >= MIN_LOSS)
    .sort(
      (a, b) =>
        Number(isMine(b.side)) - Number(isMine(a.side)) || b.lost - a.lost
    )
    .slice(0, MOMENTS);

  const items = new Map<string, WordingItem>();
  const lines: WordingRequest["lines"] = {};
  const qualities: WordingRequest["qualities"] = {};
  const add = (item: WordingItem) => items.set(keyOf(item), item);
  for (const { ply, quality } of moments) {
    const [before] = analysis.positions[ply - 1].lines;
    const [after] = analysis.positions[ply].lines;
    if (!before?.moves.length || !after) continue;
    lines[ply - 1] = shorten(before);
    lines[ply] = shorten(after);
    qualities[ply] = quality;
    add({ kind: "move", ply });
    add({ kind: "line", ply });
    if (after.moves.length > 1) add({ kind: "line", ply: ply + 1 });
  }
  if (!items.size || uciMoves.length > MAX_PLIES) return undefined;
  return {
    startFen: fens[0],
    uciMoves,
    userSide,
    lines,
    qualities,
    items: [...items.values()],
  };
};

const shorten = (line: EngineLine): EngineLine => ({
  ...line,
  moves: line.moves.slice(0, MAX_LINE),
});

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const QUALITIES: MoveQuality[] = ["inaccuracy", "mistake", "blunder"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isMoves = (value: unknown, max: number): value is string[] =>
  Array.isArray(value) &&
  value.length <= max &&
  value.every((move) => typeof move === "string" && UCI.test(move));

const isScore = (value: unknown) =>
  value === undefined || (typeof value === "number" && Number.isFinite(value));

const isLine = (value: unknown): value is EngineLine =>
  isRecord(value) &&
  isMoves(value.moves, MAX_LINE) &&
  typeof value.whiteWinChance === "number" &&
  isScore(value.whiteWinChance) &&
  isScore(value.cp) &&
  isScore(value.mate);

/**
 * True when a request holds nothing but moves and scores, so that the server
 * can't be used to send any other text to the model.
 */
export const isWordingRequest = (value: unknown): value is WordingRequest => {
  if (!isRecord(value)) return false;
  const { startFen, uciMoves, userSide, lines, qualities, items } = value;
  if (typeof startFen !== "string" || startFen.length > 100) return false;
  if (!isMoves(uciMoves, MAX_PLIES)) return false;
  if (userSide !== null && userSide !== "white" && userSide !== "black") {
    return false;
  }
  if (!isRecord(lines) || !Object.values(lines).every(isLine)) return false;
  if (
    !isRecord(qualities) ||
    !Object.values(qualities).every((q) => QUALITIES.includes(q as never))
  ) {
    return false;
  }
  if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) {
    return false;
  }
  return items.every((item) => {
    if (!isRecord(item) || !Number.isInteger(item.ply)) return false;
    const ply = item.ply as number;
    if (ply < 1 || ply > uciMoves.length + 1 || !lines[ply - 1]) return false;
    if (item.kind === "line") return true;
    return item.kind === "move" && !!lines[ply] && !!qualities[ply];
  });
};
