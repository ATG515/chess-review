import { Chess } from "chess.js";
import type {
  AnalysedMove,
  AnalysedPosition,
  GameAnalysis,
  GameRecord,
  MoveQuality,
} from "@/core";
import { MoveClassification } from "@/types/enums";
import type { GameEval } from "@/types/eval";
import { getLineWinPercentage } from "./helpers/winPercentage";
import type { AnalysisPreset } from "./presets";
import type { UciEngine } from "./uciEngine";

/** Our names for the kinds of move that Chesskit's code works out. */
const QUALITY: Record<MoveClassification, MoveQuality> = {
  [MoveClassification.Splendid]: "brilliant",
  [MoveClassification.Perfect]: "great",
  [MoveClassification.Best]: "best",
  [MoveClassification.Excellent]: "excellent",
  [MoveClassification.Okay]: "good",
  [MoveClassification.Inaccuracy]: "inaccuracy",
  [MoveClassification.Mistake]: "mistake",
  [MoveClassification.Blunder]: "blunder",
  [MoveClassification.Forced]: "forced",
  [MoveClassification.Opening]: "book",
};

/** Every board in the game, in order, with the moves in engine notation. */
export function replay(game: Pick<GameRecord, "moves" | "startFen">) {
  const chess = new Chess(game.startFen);
  const fens = [chess.fen()];
  const uciMoves = game.moves.map((san) => {
    const move = chess.move(san);
    fens.push(chess.fen());
    return move.lan;
  });
  return { fens, uciMoves };
}

export function toGameAnalysis(
  game: Pick<GameRecord, "id" | "startFen">,
  result: GameEval
): GameAnalysis {
  const positions = result.positions.map((position): AnalysedPosition => ({
    lines: position.lines.map((line) => ({
      moves: line.pv,
      depth: line.depth,
      whiteWinChance: getLineWinPercentage(line),
      ...(line.mate !== undefined ? { mate: line.mate } : { cp: line.cp }),
    })),
  }));
  const blackStarts = game.startFen?.split(" ")[1] === "b";

  const moves = result.positions.slice(1).map((position, i): AnalysedMove => {
    const isWhite = (i % 2 === 0) !== blackStarts;
    const chance = (index: number) => {
      const white = positions[index].lines[0].whiteWinChance;
      return isWhite ? white : 100 - white;
    };
    return {
      ply: i + 1,
      side: isWhite ? "white" : "black",
      quality: QUALITY[position.moveClassification ?? MoveClassification.Okay],
      bestMove: result.positions[i].bestMove,
      winChanceBefore: chance(i),
      winChanceAfter: chance(i + 1),
    };
  });

  return {
    gameId: game.id,
    preset: result.settings.preset,
    version: result.settings.version,
    analysedAt: result.settings.date,
    positions,
    moves,
    accuracy: result.accuracy,
  };
}

/** Reads a whole game. The work runs in web workers, not on the page. */
export async function analyseGame(
  engine: UciEngine,
  game: GameRecord,
  options: {
    preset: AnalysisPreset;
    /** 0 to 100. */
    onProgress?: (percent: number) => void;
    workersNb?: number;
  }
): Promise<GameAnalysis> {
  const { onProgress, ...rest } = options;
  const result = await engine.evaluateGame({
    ...replay(game),
    ...rest,
    setEvaluationProgress: onProgress,
  });
  return toGameAnalysis(game, result);
}
