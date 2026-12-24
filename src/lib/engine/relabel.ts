import type { GameAnalysis, GameRecord } from "@/core";
import { getLevels } from "./helpers/findChance";
import { getMovesClassification } from "./helpers/moveClassification";
import { QUALITY, replay } from "./analyseGame";
import type { PositionEval } from "@/types/eval";

/**
 * A saved analysis with its moves named by today's rules. The names follow
 * from the engine's scores, which are saved too, so a better rule reaches old
 * games without the engine reading them again.
 */
export const relabel = (
  game: Pick<GameRecord, "moves" | "startFen" | "source" | "white" | "black">,
  analysis: GameAnalysis
): GameAnalysis => {
  if (analysis.positions.length !== game.moves.length + 1) return analysis;

  let replayed: ReturnType<typeof replay>;
  try {
    replayed = replay(game);
  } catch {
    return analysis;
  }
  const { fens, uciMoves } = replayed;
  const positions = analysis.positions.map(({ lines }, i): PositionEval => ({
    bestMove: analysis.moves[i]?.bestMove,
    lines: lines.map(({ moves, cp, mate, depth }, at) => ({
      pv: moves,
      cp,
      mate,
      depth,
      multiPv: at + 1,
    })),
  }));
  const named = getMovesClassification(
    positions,
    uciMoves,
    fens,
    getLevels(game)
  );
  return {
    ...analysis,
    moves: analysis.moves.map((move, i) => {
      const name = named[i + 1].moveClassification;
      return name ? { ...move, quality: QUALITY[name] } : move;
    }),
  };
};
