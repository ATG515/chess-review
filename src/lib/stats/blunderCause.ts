import type { EngineLine } from "@/core";
import { Chess, type PieceSymbol } from "chess.js";

/** What went wrong, as listed on Home's middlegame card. */
export type BlunderCause =
  /** The opponent's reply takes a piece and stays ahead in material. */
  | "left-something-to-take"
  /** The reply isn't a capture, but wins material or forces checkmate. */
  | "walked-into-tactic"
  /** The best move won material or forced checkmate. */
  | "missed-winning-material"
  | "weakened-position";

const MOVES_TO_FOLLOW = 5;
const MEANINGFUL_MATERIAL = 2;

/** The lines are the engine's best ones before and after the move. */
export const getBlunderCause = (
  fenBefore: string,
  fenAfter: string,
  bestLine: EngineLine | undefined,
  replyLine: EngineLine | undefined
): BlunderCause => {
  const isWhite = fenBefore.split(" ")[1] === "w";
  const mySide = isWhite ? 1 : -1;
  const isMateFor = (line: EngineLine | undefined, side: number) =>
    line?.mate !== undefined && Math.sign(line.mate) === side;

  if (isMateFor(replyLine, -mySide)) return "walked-into-tactic";
  if (isMateFor(bestLine, mySide)) return "missed-winning-material";

  const getMaterial = (fen: string) => getWhiteMaterial(fen) * mySide;
  const before = getMaterial(fenBefore);
  const reply = replyLine?.moves ?? [];
  const afterReply = getMaterial(playMoves(fenAfter, reply));

  if (reply.length && afterReply - before <= -MEANINGFUL_MATERIAL) {
    const target = toMove(reply[0]).to;
    const isCapture = new Chess(fenAfter).get(target);
    return isCapture ? "left-something-to-take" : "walked-into-tactic";
  }

  const afterBest = getMaterial(playMoves(fenBefore, bestLine?.moves ?? []));
  return afterBest - before >= MEANINGFUL_MATERIAL
    ? "missed-winning-material"
    : "weakened-position";
};

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

/** White's material minus Black's. */
const getWhiteMaterial = (fen: string): number =>
  (fen.split(" ")[0].match(/[a-z]/gi) ?? []).reduce((sum, letter) => {
    const value = PIECE_VALUES[letter.toLowerCase() as PieceSymbol];
    return sum + (letter === letter.toUpperCase() ? value : -value);
  }, 0);

const toMove = (uci: string) => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4) as Parameters<Chess["get"]>[0],
  promotion: uci.slice(4) || undefined,
});

/** Follows an engine line for a few moves and returns the position reached. */
const playMoves = (fen: string, uciMoves: string[]): string => {
  const board = new Chess(fen);
  for (const uci of uciMoves.slice(0, MOVES_TO_FOLLOW)) {
    try {
      board.move(toMove(uci));
    } catch {
      break;
    }
  }
  return board.fen();
};
