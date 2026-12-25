import { Chess, type Square } from "chess.js";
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
import { getMaterialLost, getMaterialWon } from "./material";
import { getFindChance, type Levels } from "./findChance";

/**
 * Win chance lost, for each name after "best". Chess.com publishes 2, 5, 10 and
 * 20, and in its reviews the smaller two are a bit wider by our engine.
 */
const EXCELLENT = 3.5;
const INACCURACY = 6;
/** Below this, a slip is a miss only if it loses two pawns or more. */
const MISTAKE = 10;
const BLUNDER = 20;
/**
 * Losing this much is a blunder even when nothing concrete was overlooked, or
 * a miss if it only wastes a chance. A blunder loses about this on average.
 */
const CATASTROPHE = 40;
/** A move this close to the best one, in win chance, is as good as it. */
const NEARLY_BEST = 2;
/**
 * A sacrifice may cost a bit more and leave the mover a bit worse. These come
 * from comparing with the moves that Chess.com calls brilliant.
 */
const SACRIFICE = { nearlyBest: 5, standsBadly: 40 };
/** With another move that wins this surely, there was nothing to find. */
const WINS_ANYWAY = 90;
/** The same for a sacrifice that forces checkmate, which is always a find. */
const WINS_ANYWAY_BEFORE_MATE = 98;
/**
 * What a great move is, in win chance. It is critical to the game: the only
 * good one by far, or the only right answer to a mistake. These numbers come
 * from comparing with Chess.com's own game reviews.
 */
const GREAT = {
  standsBadly: 40,
  winsAnyway: 80,
  onlyGoodMove: 20,
  /** Enough for a move that isn't there to be seen, or a trade. */
  onlyGoodMoveToFind: 12,
  /** By our own test: with less, one in six greats had a good alternative. */
  rightAnswer: 10,
  theirMistake: 15,
};
/** A best move this near to great, in win chance, gets a longer look too. */
const CLOSE_CALL = {
  standsBadly: 36,
  winsAnyway: 88,
  atLeast: 8,
  atMost: 20,
};
/**
 * Named gambits give something up, and are still theory. A move that loses
 * more than this is judged like any other.
 */
const BAD_THEORY = 20;
/**
 * Win chance the other side just gave away, for a bad reply to only waste it.
 * The mover then stands about where they stood before that, or a bit worse.
 */
const A_CHANCE = 12;
const ABOUT_THE_SAME = 15;
/** A blunder loses at least this much, in pawns, or allows checkmate. */
const REAL_LOSS = 2;
const A_PAWN = 1;
/** Material is overlooked if it goes this soon: by their second move. */
const SOON = 3;
/** From this win chance, about a pawn up, there is an advantage to keep. */
const ADVANTAGE = 60;
/** Losing this much is a blunder even when it only wastes a chance. */
const HEAVY_LOSS = 4;
/** Letting a checkmate in this many moves slip is a mistake, even if winning. */
const SHORT_MATE = 3;
/** A longer one, up to this many moves, is still worth more than "excellent". */
const LONG_MATE = 7;
/**
 * In a decided game the win chance hardly moves, whatever is played. Losing
 * this much, in hundredths of a pawn, is still not "excellent".
 */
const A_PIECE = 300;
/** A second line this close to the first, in hundredths of a pawn, ties it. */
const TIED = 20;
/** Out of check with this few moves to choose from is no find. */
const FEW_MOVES = 3;

/**
 * A player's rating can move a name one step, and never makes a plain move
 * special. These are chances that a player of that level finds the move. A
 * great one that few find, and that wins at least a piece in the end, is
 * brilliant for them. A sacrifice that most find is great, and a great move
 * that nearly anyone finds is only the best one.
 */
const RARELY_FOUND = 0.3;
const WINS_A_PIECE = 3;
const OFTEN_FOUND = 0.6;
const OBVIOUS = 0.7;

const bookPositions = new Map(openings.map(({ fen, name }) => [fen, name]));

/** Everything the rules look at. Win chances are the mover's own. */
interface PlayedMove {
  fen: string;
  move: string;
  before: number;
  after: number;
  /** The best move that wasn't played, if the engine looked at one. */
  alternative?: number;
  /** The next one after that. */
  secondAlternative?: number;
  /** Whether the engine liked it as much as the best move, before and after. */
  isTied: boolean;
  /** All the other moves that the engine looked at. */
  otherMoves: string[];
  /** What the move cost, in hundredths of a pawn, with no checkmate in sight. */
  pawnsLost: number;
  /** What the engine would have played, and how it goes on after the move. */
  bestLine: string[];
  answer: string[];
  /** The win chance before the other side's last move. */
  earlierChance?: number;
  /** The mover's move before this one. */
  earlier?: { fen: string; move: string };
  /** Moves to checkmate: above 0 when the mover gives it. */
  mateBefore?: number;
  mateAfter?: number;
  /** How strong the mover is, if that is known. */
  level?: number;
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
  fens: string[],
  levels: Levels = {}
): PositionEval[] => {
  let currentOpening: string | undefined = undefined;
  // The moves on the way to a named opening are theory too.
  const lastNamed = fens.reduce(
    (last, fen, index) => (bookPositions.has(boardOf(fen)) ? index : last),
    0
  );

  return rawPositions.map((rawPosition, index) => {
    if (index === 0) return rawPosition;

    const previous = rawPositions[index - 1];
    const fen = fens[index - 1];
    const played = getPlayed(rawPositions, uciMoves, fens, levels, index);

    const opening = bookPositions.get(boardOf(fens[index]));
    currentOpening = opening ?? currentOpening;
    const lost = played.before - played.after;
    const isBook =
      (opening && lost <= BAD_THEORY) ||
      (index < lastNamed && lost <= INACCURACY);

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

/** The move that led to the position at this place. */
const getPlayed = (
  positions: PositionEval[],
  uciMoves: string[],
  fens: string[],
  levels: Levels,
  index: number
): PlayedMove => {
  const previous = positions[index - 1];
  const fen = fens[index - 1];
  const move = uciMoves[index - 1];
  const sign = fen.split(" ")[1] === "w" ? 1 : -1;
  const chance = (line: LineEval) => {
    const white = getLineWinPercentage(line);
    return sign === 1 ? white : 100 - white;
  };
  const mate = ({ mate }: LineEval) => mate && mate * sign;
  const position = positions[index];
  const [{ cp: cpBefore }, { cp: cpAfter }] = [
    previous.lines[0],
    position.lines[0],
  ];
  const [alternative, secondAlternative] = previous.lines.filter(
    (line) => line.pv[0] !== move
  );
  const own = previous.lines.find((line) => line.pv[0] === move);
  return {
    fen,
    move,
    before: chance(previous.lines[0]),
    after: chance(position.lines[0]),
    alternative: alternative && chance(alternative),
    secondAlternative: secondAlternative && chance(secondAlternative),
    isTied:
      own?.cp !== undefined &&
      cpBefore !== undefined &&
      (cpBefore - own.cp) * sign <= TIED &&
      chance(position.lines[0]) >= chance(previous.lines[0]),
    otherMoves: previous.lines
      .map((line) => line.pv[0])
      .filter((other) => other !== move),
    pawnsLost:
      cpBefore === undefined || cpAfter === undefined
        ? 0
        : (cpBefore - cpAfter) * sign,
    bestLine: previous.lines[0].pv,
    answer: position.lines[0].pv,
    earlierChance:
      index > 1 ? chance(positions[index - 2].lines[0]) : undefined,
    earlier:
      index > 2
        ? { fen: fens[index - 3], move: uciMoves[index - 3] }
        : undefined,
    mateBefore: mate(previous.lines[0]),
    mateAfter: mate(position.lines[0]),
    level: sign === 1 ? levels.white : levels.black,
    isRecapture:
      index > 1 &&
      isSimplePieceRecapture(fens[index - 2], [uciMoves[index - 2], move]),
    isBest: move === previous.bestMove,
  };
};

/**
 * The boards before and after each move that a longer look could still make or
 * unmake great or brilliant: those named so, and the best moves near the line.
 */
export const getCloseCalls = (
  positions: PositionEval[],
  uciMoves: string[],
  fens: string[],
  levels: Levels = {}
): number[] => {
  const named = getMovesClassification(positions, uciMoves, fens, levels);
  const isCloseCall = (index: number) => {
    const name = named[index].moveClassification;
    if (name === MoveClassification.Splendid) return true;
    if (name === MoveClassification.Perfect) return true;
    if (name !== MoveClassification.Best) return false;
    const { isBest, after, alternative } = getPlayed(
      positions,
      uciMoves,
      fens,
      levels,
      index
    );
    return (
      isBest &&
      alternative !== undefined &&
      alternative <= CLOSE_CALL.winsAnyway &&
      after >= CLOSE_CALL.standsBadly &&
      after - alternative >= CLOSE_CALL.atLeast &&
      after - alternative < CLOSE_CALL.atMost
    );
  };
  const boards = uciMoves.flatMap((_, i) =>
    isCloseCall(i + 1) ? [i, i + 1] : []
  );
  return [...new Set(boards)];
};

const boardOf = (fen: string) => fen.split(" ")[0];

/** Counting moves is slow, so not when the engine found several. */
const isOnlyMove = (fen: string, { lines }: PositionEval) =>
  lines.length === 1 && getLegalMovesNb(fen) === 1;

const classify = (played: PlayedMove): MoveClassification => {
  if (isSplendid(played)) {
    return findChanceOf(played) >= OFTEN_FOUND
      ? MoveClassification.Perfect
      : MoveClassification.Splendid;
  }
  if (isPerfect(played)) {
    const found = findChanceOf(played);
    if (found >= OBVIOUS) return MoveClassification.Best;
    return found <= RARELY_FOUND && isWinningPiece(played)
      ? MoveClassification.Splendid
      : MoveClassification.Perfect;
  }
  if (played.isBest || played.isTied || isFastestMate(played)) {
    return MoveClassification.Best;
  }

  const lost = played.before - played.after;
  const overlooked =
    isMateMissed(played, SHORT_MATE) || isMateMuchSlower(played);
  if (lost > INACCURACY || overlooked) {
    const costs = getCost(played);
    if (lost > BLUNDER) {
      if (costs >= HEAVY_LOSS) return MoveClassification.Blunder;
      if (costs >= REAL_LOSS && !wastesChance(played)) {
        return MoveClassification.Blunder;
      }
    }
    if (lost >= CATASTROPHE) {
      return wastesChance(played)
        ? MoveClassification.Mistake
        : MoveClassification.Blunder;
    }
    return overlooked || isMiss(played, costs)
      ? MoveClassification.Mistake
      : MoveClassification.Inaccuracy;
  }
  if (
    lost > EXCELLENT ||
    played.pawnsLost >= A_PIECE ||
    isMateMissed(played, LONG_MATE) ||
    isMateSlower(played)
  ) {
    return MoveClassification.Okay;
  }
  return MoveClassification.Excellent;
};

/**
 * Something was there to see: material that goes soon, a tactic that would have
 * won some, or an advantage that the other side had just given. A move that is
 * only bad is an inaccuracy, short of a catastrophe. So is one that costs a
 * pawn far down the line, which nobody overlooks.
 */
const isMiss = (played: PlayedMove, costs: number): boolean => {
  const { fen, move, bestLine, answer, before, after } = played;
  const isBig = before - after > MISTAKE;
  if (costs >= REAL_LOSS && isBig) return true;
  if (costs >= (isBig ? A_PAWN : REAL_LOSS)) {
    const soon = getCost({ ...played, answer: answer.slice(0, SOON) });
    if (soon >= A_PAWN) return true;
  }
  return (
    isBig &&
    ((before >= ADVANTAGE && wastesChance(played)) ||
      (played.mateBefore ?? 0) > 0 ||
      getMaterialWon(fen, bestLine) - getMaterialWon(fen, [move, ...answer]) >=
        REAL_LOSS)
  );
};

/** Not by taking it at once, which is no find, but some moves later. */
const isWinningPiece = ({ fen, move, answer, mateAfter = 0 }: PlayedMove) =>
  !new Chess(fen).get(squareTo(move)) &&
  (mateAfter > 0 || getMaterialWon(fen, [move, ...answer]) >= WINS_A_PIECE);

/** Not a number without a rating, so that no comparison holds. */
const findChanceOf = (played: PlayedMove): number => {
  const { fen, move, level, before, after, alternative, earlierChance } =
    played;
  if (level === undefined || alternative === undefined) return NaN;
  const slip = earlierChance === undefined ? 0 : before - earlierChance;
  return getFindChance(fen, move, level, after - alternative, slip);
};

/** The other side slipped, and this lets them get away with it. */
const wastesChance = ({ before, after, earlierChance }: PlayedMove): boolean =>
  earlierChance !== undefined &&
  before - earlierChance >= A_CHANCE &&
  after >= earlierChance - ABOUT_THE_SAME;

/** What it loses on the board, in pawns, and not only in win chance. */
const getCost = (played: PlayedMove): number =>
  played.mateAfter !== undefined && played.mateAfter < 0
    ? Infinity
    : getMaterialLost({ ...played, earlier: played.earlier?.fen });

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

/** The move the game hung on, when it wasn't one that anyone would play. */
const isPerfect = (played: PlayedMove): boolean => {
  const { fen, move, before, after, alternative, earlierChance } = played;
  const isTrading = isTrade(fen, move);
  const isHardToSee = isTrading || !new Chess(fen).get(squareTo(move));
  const isCritical =
    alternative !== undefined &&
    isFind(played, GREAT.winsAnyway, {
      nearlyBest: NEARLY_BEST,
      standsBadly: GREAT.standsBadly,
    }) &&
    (after - alternative >=
      (isHardToSee ? GREAT.onlyGoodMoveToFind : GREAT.onlyGoodMove) ||
      (after - alternative >= GREAT.rightAnswer &&
        earlierChance !== undefined &&
        !isTrading &&
        before - earlierChance >= GREAT.theirMistake));
  return (
    (isCritical || isBetterThanTaking(played)) &&
    played.mateBefore !== 1 &&
    !played.isRecapture &&
    !isLeavingCheck(fen) &&
    !isPlainRescue(fen, move, played.otherMoves) &&
    getFreeMaterial(fen, move) <= 1
  );
};

/**
 * A piece was there to take, which is just as good or nearly, and nothing else
 * was. In 425 Lichess games, three in ten found the better move.
 */
const isBetterThanTaking = (played: PlayedMove): boolean => {
  const { fen, move, after, otherMoves, isBest, secondAlternative } = played;
  const board = new Chess(fen);
  const takesPiece = (uci: string) =>
    (board.get(squareTo(uci))?.type ?? "p") !== "p";
  return (
    isBest &&
    secondAlternative !== undefined &&
    isFind({ ...played, alternative: secondAlternative }, GREAT.winsAnyway, {
      nearlyBest: NEARLY_BEST,
      standsBadly: GREAT.standsBadly,
    }) &&
    after - secondAlternative >= GREAT.onlyGoodMoveToFind &&
    board.get(move.slice(0, 2) as Square)?.type !== "k" &&
    takesPiece(otherMoves[0]) &&
    !takesPiece(move)
  );
};

const squareTo = (move: string) => move.slice(2, 4) as Square;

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
  { nearlyBest, standsBadly }: { nearlyBest: number; standsBadly: number }
): boolean =>
  alternative !== undefined &&
  alternative <= winsAnyway &&
  after >= standsBadly &&
  (before - after <= nearlyBest || (isBest && after >= alternative));

/** Checkmate was near and is gone, which may hardly change the win chance. */
const isMateMissed = (
  { mateBefore = 0, mateAfter = 0 }: PlayedMove,
  within: number
) => mateBefore > 0 && mateBefore <= within && mateAfter <= 0;

/** Checkmate, or as close to it as the best move. */
const isFastestMate = ({ mateBefore = 0, mateAfter = 0, answer }: PlayedMove) =>
  mateAfter > 0 && (!answer.length || mateAfter < mateBefore);

/** Checkmate still comes, but a short one got a lot longer. */
const isMateMuchSlower = ({ mateBefore = 0, mateAfter = 0 }: PlayedMove) =>
  mateBefore > 0 && mateBefore <= SHORT_MATE && mateAfter >= 3 * mateBefore - 1;

const isMateSlower = ({ mateBefore = 0, mateAfter = 0 }: PlayedMove) =>
  mateBefore > 1 && mateBefore <= SHORT_MATE && mateAfter >= 1.5 * mateBefore;
