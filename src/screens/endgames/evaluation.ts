import { Chess } from "chess.js";
import type { EngineScore } from "@/core";
import type { EndgameState } from "@/lib/endgames";

export interface Evaluation {
  score: EngineScore;
  /** 0 to 100. */
  whiteWinChance: number;
}

const EVEN: Evaluation = { score: { cp: 0 }, whiteWinChance: 50 };

/** Boards that are over have no lines to read. */
const readFinished = (fen: string): Evaluation | undefined => {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const isWhite = chess.turn() === "b";
    return {
      score: { mate: isWhite ? 1 : -1 },
      whiteWinChance: isWhite ? 100 : 0,
    };
  }
  return chess.isDraw() ? EVEN : undefined;
};

/**
 * Who is ahead on the last of these boards. Until the engine has read it, the
 * bar stays where it was on the board before.
 */
export const evaluationAt = (
  fens: string[],
  readings: EndgameState["readings"]
): Evaluation => {
  const finished = readFinished(fens.at(-1)!);
  if (finished) return finished;
  const line = fens
    .map((fen) => readings[fen]?.lines[0])
    .filter((known) => known)
    .at(-1);
  if (!line) return EVEN;
  const { cp, mate, whiteWinChance } = line;
  return { score: mate === undefined ? { cp } : { mate }, whiteWinChance };
};
