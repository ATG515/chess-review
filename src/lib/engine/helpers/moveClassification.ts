import { Chess } from "chess.js";
import { LineEval, PositionEval } from "@/types/eval";
import { getLineWinPercentage } from "./winPercentage";
import { MoveClassification } from "@/types/enums";
import { openings } from "@/data/openings";
import { getLegalMovesNb, isSimplePieceRecapture } from "@/lib/chess";
import {
  getFreeMaterial,
  getSacrificed,
  isPlainRescue,
  isTrade,
} from "./sacrifice";

/** A move this close to the best one, in win chance, is as good as it. */
const NEARLY_BEST = 2;
/** Below this, a move was no find: the mover still stands badly. */
const STANDS_BADLY = 45;
/**
 * A sacrifice may cost a bit more and leave the mover a bit worse. These come
 * from comparing with the moves that Chess.com calls brilliant.
 */
const SACRIFICE = { nearlyBest: 5, standsBadly: 40 };
/** With another move that wins this surely, there was nothing to find. */
const WINS_ANYWAY = 90;
/** The same for a sacrifice that forces checkmate, which is always a find. */
const WINS_ANYWAY_BEFORE_MATE = 97;
/** How far behind the next best move is when there is only one good one. */
const ONLY_GOOD_MOVE = 10;
/** Winning a pawn explains a gap up to this. */
const WORTH_A_PAWN = 20;
/**
 * Named gambits give something up, and are still theory. A move that loses
 * more than this is judged like any other.
 */
const BAD_THEORY = 20;
/** Letting a checkmate in this many moves slip is never a good move. */
const SHORT_MATE = 5;
/**
 * In a decided game the win chance hardly moves, whatever is played. Losing
 * this much, in hundredths of a pawn, is still not "excellent".
 */
const A_PIECE = 300;
/** Out of check with this few moves to choose from is no find. */
const FEW_MOVES = 3;

const bookPositions = new Map(openings.map(({ fen, name }) => [fen, name]));

/** Everything the rules look at. Win chances are the mover's own. */
interface PlayedMove {
  fen: string;
  move: string;
  before: number;
  after: number;
  /** The best move that wasn't played, if the engine looked at one. */
  alternative?: number;
  /** All the other moves that the engine looked at. */
  otherMoves: string[];
  /** What the move cost, in hundredths of a pawn, with no checkmate in sight. */
  pawnsLost: number;
  /** The mover's move before this one. */
  earlier?: { fen: string; move: string };
  /** Moves to checkmate: above 0 when the mover gives it. */
  mateBefore?: number;
  mateAfter?: number;
  isRecapture: boolean;
  isBest: boolean;
}

/**
 * Names every move from the engine's scores. The first position is the start,
 * so it has no move.
 */
export const getMovesClassification = (
  rawPositions: PositionEval[],
  uciMoves: string[],
  fens: string[]
): PositionEval[] => {
  let currentOpening: string | undefined = undefined;

  return rawPositions.map((rawPosition, index) => {
    if (index === 0) return rawPosition;

    const previous = rawPositions[index - 1];
    const fen = fens[index - 1];
    const move = uciMoves[index - 1];
    const sign = fen.split(" ")[1] === "w" ? 1 : -1;
    const chance = (line: LineEval) => {
      const white = getLineWinPercentage(line);
      return sign === 1 ? white : 100 - white;
    };
    const mate = ({ mate }: LineEval) => mate && mate * sign;
    const [{ cp: cpBefore }, { cp: cpAfter }] = [
      previous.lines[0],
      rawPosition.lines[0],
    ];
    const alternative = previous.lines.find((line) => line.pv[0] !== move);
    const played: PlayedMove = {
      fen,
      move,
      before: chance(previous.lines[0]),
      after: chance(rawPosition.lines[0]),
      alternative: alternative && chance(alternative),
      otherMoves: previous.lines
        .map((line) => line.pv[0])
        .filter((other) => other !== move),
      pawnsLost:
        cpBefore === undefined || cpAfter === undefined
          ? 0
          : (cpBefore - cpAfter) * sign,
      earlier:
        index > 2
          ? { fen: fens[index - 3], move: uciMoves[index - 3] }
          : undefined,
      mateBefore: mate(previous.lines[0]),
      mateAfter: mate(rawPosition.lines[0]),
      isRecapture:
        index > 1 &&
        isSimplePieceRecapture(fens[index - 2], [uciMoves[index - 2], move]),
      isBest: move === previous.bestMove,
    };

    const opening = bookPositions.get(fens[index].split(" ")[0]);
    currentOpening = opening ?? currentOpening;
    const isBook = opening && played.before - played.after <= BAD_THEORY;

    return {
      ...rawPosition,
      opening: currentOpening,
      moveClassification: isBook
        ? MoveClassification.Opening
        : isOnlyMove(fen, previous)
          ? MoveClassification.Forced
          : classify(played),
    };
  });
};

/** Counting moves is slow, so not when the engine found several. */
const isOnlyMove = (fen: string, { lines }: PositionEval) =>
  lines.length === 1 && getLegalMovesNb(fen) === 1;

const classify = (played: PlayedMove): MoveClassification => {
  if (isSplendid(played)) return MoveClassification.Splendid;
  if (isPerfect(played)) return MoveClassification.Perfect;
  if (played.isBest) return MoveClassification.Best;

  const lost = played.before - played.after;
  if (lost > 20) return MoveClassification.Blunder;
  if (lost > 10) return MoveClassification.Mistake;
  if (lost > 5 || isMateMissed(played)) {
    return MoveClassification.Inaccuracy;
  }
  if (lost > 2 || played.pawnsLost >= A_PIECE) return MoveClassification.Okay;
  return MoveClassification.Excellent;
};

/** A good piece sacrifice that the game was still open enough to need. */
const isSplendid = (played: PlayedMove): boolean => {
  const { fen, move, mateAfter, earlier } = played;
  const forcesMate = mateAfter !== undefined && mateAfter > 0;
  return (
    isFind(
      played,
      forcesMate ? WINS_ANYWAY_BEFORE_MATE : WINS_ANYWAY,
      SACRIFICE
    ) && isNewSacrifice(fen, move, earlier)
  );
};

/** Leaving the same piece there for another move isn't a second sacrifice. */
const isNewSacrifice = (
  fen: string,
  move: string,
  earlier: PlayedMove["earlier"]
): boolean => {
  const sacrificed = getSacrificed(fen, move);
  if (!sacrificed.length || !earlier) return sacrificed.length > 0;
  const before = getSacrificed(earlier.fen, earlier.move);
  return sacrificed.some(
    (square) => square === move.slice(2, 4) || !before.includes(square)
  );
};

/** The only good move, when it wasn't one that anyone would play. */
const isPerfect = (played: PlayedMove): boolean => {
  const { fen, move, after, alternative, otherMoves, isRecapture } = played;
  if (alternative === undefined || !isFind(played, WINS_ANYWAY)) return false;
  const gap = after - alternative;
  if (gap <= ONLY_GOOD_MOVE || isRecapture || isLeavingCheck(fen)) {
    return false;
  }
  if (isTrade(fen, move) || isPlainRescue(fen, move, otherMoves)) return false;

  const free = getFreeMaterial(fen, move);
  return free === 0 || (free === 1 && gap > WORTH_A_PAWN);
};

const isLeavingCheck = (fen: string): boolean => {
  const board = new Chess(fen);
  return board.inCheck() && board.moves().length <= FEW_MOVES;
};

/**
 * As good as the best move, in a game that wasn't decided. The engine's own
 * best move can score a bit lower once played, because the next search sees
 * further. It is still the best if nothing else scored higher.
 */
const isFind = (
  { before, after, alternative, isBest }: PlayedMove,
  winsAnyway: number,
  { nearlyBest, standsBadly } = {
    nearlyBest: NEARLY_BEST,
    standsBadly: STANDS_BADLY,
  }
): boolean =>
  alternative !== undefined &&
  alternative <= winsAnyway &&
  after >= standsBadly &&
  (before - after <= nearlyBest || (isBest && after >= alternative));

/** When winning by a lot, this hardly changes the win chance. */
const isMateMissed = ({ mateBefore = 0, mateAfter = 0 }: PlayedMove) =>
  mateBefore > 0 && mateBefore <= SHORT_MATE && mateAfter <= 0;
