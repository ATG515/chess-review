import type { EngineScore } from "@/core";
import { getLineWinPercentage } from "@/lib/engine/helpers/winPercentage";
import type { FindPosition } from "./course";

/** About what White's first move is worth. */
const START: EngineScore = { cp: 20 };

/**
 * Who is ahead on the last of these boards: from the counted positions, or from
 * the engine. Until the engine has read it, the score of the board before stays.
 */
export function evaluationAt(
  fens: string[],
  find: FindPosition,
  scores: Record<string, EngineScore>
): { score: EngineScore; whiteWinChance: number } {
  const scoreOf = (fen: string): EngineScore | undefined => {
    const cp = find(fen)?.cp;
    return cp === undefined ? scores[fen] : { cp };
  };
  const score =
    fens
      .map(scoreOf)
      .filter((known) => known)
      .at(-1) ?? START;
  return {
    score,
    whiteWinChance: getLineWinPercentage({
      ...score,
      pv: [],
      depth: 0,
      multiPv: 1,
    }),
  };
}
