import { LineEval, PositionEval } from "@/types/eval";
import { getLineWinPercentage } from "./winPercentage";
import { MoveClassification } from "@/types/enums";
import { openings } from "@/data/openings";
import { getLegalMovesNb, isSimplePieceRecapture } from "@/lib/chess";
import { getFreeMaterial, isSacrifice } from "./sacrifice";

/** A move this close to the best one, in win chance, is as good as it. */
const NEARLY_BEST = 2;
/** Below this, a move was no find: the mover still stands badly. */
const STANDS_BADLY = 45;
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

const bookPositions = new Map(openings.map(({ fen, name }) => [fen, name]));

/** Everything the rules look at. Win chances are the mover's own. */
interface PlayedMove {
  fen: string;
  move: string;
  before: number;
  after: number;
  /** The best move that wasn't played, if the engine looked at one. */
  alternative?: number;
  /** Moves to checkmate: above 0 when the mover gives it. */
  mateBefore?: number;
  mateAfter?: number;
  isRecapture: boolean;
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
    const alternative = previous.lines.find((line) => line.pv[0] !== move);
    const played: PlayedMove = {
      fen,
      move,
      before: chance(previous.lines[0]),
      after: chance(rawPosition.lines[0]),
      alternative: alternative && chance(alternative),
      mateBefore: mate(previous.lines[0]),
      mateAfter: mate(rawPosition.lines[0]),
      isRecapture:
        index > 1 &&
        isSimplePieceRecapture(fens[index - 2], [uciMoves[index - 2], move]),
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
          : classify(played, move === previous.bestMove),
    };
  });
};

/** Counting moves is slow, so not when the engine found several. */
const isOnlyMove = (fen: string, { lines }: PositionEval) =>
  lines.length === 1 && getLegalMovesNb(fen) === 1;

const classify = (played: PlayedMove, isBest: boolean): MoveClassification => {
  if (isSplendid(played)) return MoveClassification.Splendid;
  if (isPerfect(played)) return MoveClassification.Perfect;
  if (isBest) return MoveClassification.Best;

  const lost = played.before - played.after;
  if (lost > 20) return MoveClassification.Blunder;
  if (lost > 10) return MoveClassification.Mistake;
  if (lost > 5 || isMateMissed(played)) {
    return MoveClassification.Inaccuracy;
  }
  if (lost > 2) return MoveClassification.Okay;
  return MoveClassification.Excellent;
};

/** A good piece sacrifice that the game was still open enough to need. */
const isSplendid = (played: PlayedMove): boolean => {
  const { fen, move, mateAfter } = played;
  const forcesMate = mateAfter !== undefined && mateAfter > 0;
  return (
    isFind(played, forcesMate ? WINS_ANYWAY_BEFORE_MATE : WINS_ANYWAY) &&
    isSacrifice(fen, move)
  );
};

/** The only good move, when it wasn't simply there to take. */
const isPerfect = (played: PlayedMove): boolean => {
  const { fen, move, after, alternative, isRecapture } = played;
  if (alternative === undefined || !isFind(played, WINS_ANYWAY)) return false;
  const gap = after - alternative;
  if (gap <= ONLY_GOOD_MOVE || isRecapture) return false;

  const free = getFreeMaterial(fen, move);
  return free === 0 || (free === 1 && gap > WORTH_A_PAWN);
};

/** As good as the best move, in a game that wasn't decided. */
const isFind = (
  { before, after, alternative }: PlayedMove,
  winsAnyway: number
): boolean =>
  alternative !== undefined &&
  alternative <= winsAnyway &&
  after >= STANDS_BADLY &&
  before - after <= NEARLY_BEST;

/** When winning by a lot, this hardly changes the win chance. */
const isMateMissed = ({ mateBefore = 0, mateAfter = 0 }: PlayedMove) =>
  mateBefore > 0 && mateBefore <= SHORT_MATE && mateAfter <= 0;
