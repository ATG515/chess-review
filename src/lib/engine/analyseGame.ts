import { Chess } from "chess.js";
import type {
  AnalysedMove,
  AnalysedPosition,
  GameAnalysis,
  GameRecord,
  MoveQuality,
} from "@/core";
import { MoveClassification } from "@/types/enums";
import type { GameEval, PositionEval } from "@/types/eval";
import { getLevels } from "./helpers/findChance";
import { getLineWinPercentage } from "./helpers/winPercentage";
import { ANALYSIS_PRESETS, type AnalysisPreset } from "./presets";
import type { UciEngine } from "./uciEngine";

/** Our names for the kinds of move that Chesskit's code works out. */
export const QUALITY: Record<MoveClassification, MoveQuality> = {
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

const toAnalysedPosition = ({
  lines,
}: Pick<PositionEval, "lines">): AnalysedPosition => ({
  lines: lines.map((line) => ({
    moves: line.pv,
    depth: line.depth,
    whiteWinChance: getLineWinPercentage(line),
    ...(line.mate !== undefined ? { mate: line.mate } : { cp: line.cp }),
  })),
});

export function toGameAnalysis(
  game: Pick<GameRecord, "id" | "startFen">,
  result: GameEval
): GameAnalysis {
  const positions = result.positions.map(toAnalysedPosition);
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
    playedLike: result.estimatedElo,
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
    finished?: Map<string, PositionEval>;
    onPosition?: (done: number, total: number) => void;
  }
): Promise<GameAnalysis> {
  const { onProgress, ...rest } = options;
  const result = await engine.evaluateGame({
    ...replay(game),
    ...rest,
    playersRatings: { white: game.white.rating, black: game.black.rating },
    levels: getLevels(game),
    setEvaluationProgress: onProgress,
  });
  return toGameAnalysis(game, result);
}

/**
 * Reads one move that wasn't played, as if it had been. Uses the full settings,
 * so it can be compared with the game's own analysis.
 */
export async function analyseMove(
  engine: UciEngine,
  fen: string,
  uciMove: string,
  /** Boards read before. They aren't read again. */
  finished?: Map<string, PositionEval>
): Promise<{
  before: AnalysedPosition;
  after: AnalysedPosition;
  quality: MoveQuality;
}> {
  const chess = new Chess(fen);
  chess.move(uciMove);
  const result = await engine.evaluateGame({
    fens: [fen, chess.fen()],
    uciMoves: [uciMove],
    preset: "standard",
    finished,
  });
  const { positions, moves } = toGameAnalysis(
    { id: "pgn:try", startFen: fen },
    result
  );
  const [before, after] = positions;
  return { before, after, quality: moves[0].quality };
}

/** Reads one board that isn't over, with the effort of the full settings. */
export const analyseBoard = async (
  engine: UciEngine,
  fen: string
): Promise<AnalysedPosition> =>
  toAnalysedPosition(
    await engine.evaluatePosition(fen, ANALYSIS_PRESETS.standard)
  );
