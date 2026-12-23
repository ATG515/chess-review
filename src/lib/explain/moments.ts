import type { AnalysedMove, MoveQuality } from "@/core";
import { getContext, standingFor } from "./context";
import { explainLine, explainLineStep, explainMove, moveAt } from "./index";
import { play } from "./position";
import { sideFor } from "./sentences";
import {
  type AboutGame,
  findTurningPoint,
  inWords,
  nameMove,
  QUICK,
  readClocks,
  STANDINGS,
} from "./summary";
import type { GameToExplain, Reason, Voice } from "./types";

/** A move that mattered, with what there is to take from it. */
export interface KeyMoment {
  ply: number;
  quality: MoveQuality;
  /** Whether it went wrong, or was hard to find. */
  kind: "mistake" | "find";
  /** What was missed or done well, in one short sentence. */
  title: string;
  /** What the move led to, or why it was good. */
  happened: string;
  /** The move that was better, after a mistake. */
  better?: { move: string; text: string };
  /** What to do next time. */
  lesson: string;
  /** The side that lost never got back into the game after it. */
  isTurningPoint: boolean;
}

const MAX_MISTAKES = 8;
const MAX_FINDS = 3;
/** With fewer mistakes than this, the smaller ones are worth a look too. */
const ENOUGH_MISTAKES = 3;

/** Below this win chance, a small slip changed nothing. */
const HOPELESS = 15;

const BIG: MoveQuality[] = ["mistake", "blunder"];
const FINDS: MoveQuality[] = ["brilliant", "great"];

/**
 * The player's biggest mistakes and best finds, in the order they were
 * played. For a game between other people, those of both sides.
 */
export const findKeyMoments = (
  game: GameToExplain,
  about: AboutGame
): KeyMoment[] => {
  const { analysis, userSide } = game;
  const mine = analysis.moves.filter(
    ({ side }) => !userSide || side === userSide
  );
  const mistakes = biggest(
    mine.filter(({ quality }) => BIG.includes(quality)),
    lostBy,
    MAX_MISTAKES
  );
  const small = biggest(
    mine.filter(
      ({ quality, winChanceBefore }) =>
        quality === "inaccuracy" && winChanceBefore >= HOPELESS
    ),
    lostBy,
    Math.max(0, ENOUGH_MISTAKES - mistakes.length)
  );
  const finds = biggest(
    mine.filter(({ quality }) => FINDS.includes(quality)),
    (move) => gapAt(game, move),
    MAX_FINDS
  );
  const turn = findTurningPoint(game, about);

  return [...mistakes, ...small, ...finds]
    .sort((a, b) => a.ply - b.ply)
    .map((move) => ({
      ...(finds.includes(move)
        ? describeFind(game, move)
        : describeMistake(game, move, about)),
      ply: move.ply,
      quality: move.quality,
      isTurningPoint: move.ply === turn,
    }));
};

type Described = Omit<KeyMoment, "ply" | "quality" | "isTurningPoint">;

const biggest = (
  moves: AnalysedMove[],
  size: (move: AnalysedMove) => number,
  count: number
) => [...moves].sort((a, b) => size(b) - size(a)).slice(0, count);

const lostBy = ({ winChanceBefore, winChanceAfter }: AnalysedMove) =>
  winChanceBefore - winChanceAfter;

/** The best move that wasn't played. */
const secondBest = ({ analysis, uciMoves }: GameToExplain, ply: number) =>
  analysis.positions[ply - 1].lines.find(
    ({ moves }) => moves.length && moves[0] !== uciMoves[ply - 1]
  );

/** How far the next best move falls behind. Brilliant moves come first. */
const gapAt = (
  game: GameToExplain,
  { ply, quality, side, ...move }: AnalysedMove
) => {
  const second = secondBest(game, ply);
  if (!second) return 0;
  const chance =
    side === "white" ? second.whiteWinChance : 100 - second.whiteWinChance;
  return move.winChanceAfter - chance + (quality === "brilliant" ? 100 : 0);
};

const voiceOf = ({ userSide }: GameToExplain): Voice =>
  userSide ? { player: userSide === "white" ? "w" : "b" } : {};

const joined = (...sentences: (string | false | undefined)[]) =>
  sentences.filter(Boolean).join(" ");

const describeMistake = (
  game: GameToExplain,
  move: AnalysedMove,
  about: AboutGame
): Described => {
  const { ply } = move;
  const { text, reason } = explainMove(game, ply);
  const best = game.analysis.positions[ply - 1].lines[0]?.moves[0];
  const hasBetter = best && best !== game.uciMoves[ply - 1];
  const san = hasBetter && play(game.fens[ply - 1], best)?.san;
  return {
    kind: "mistake",
    title: text,
    happened: joined(
      !isMissedChance(reason) && describeReply(game, ply),
      describeChange(game, move)
    ),
    better: san
      ? { move: san, text: explainLine(game, ply, 0).text }
      : undefined,
    lesson: joined(lessonOf(reason), describeClock(game, ply, about)),
  };
};

/** Nothing the other side does next explains these. */
const isMissedChance = ({ kind }: Reason) =>
  kind.startsWith("missed") || kind === "betterMove" || kind === "stalemate";

/** The answer that shows what was wrong, and whether it was played. */
const describeReply = (game: GameToExplain, ply: number) => {
  const { fens, uciMoves, analysis } = game;
  const uci = analysis.positions[ply].lines[0]?.moves[0];
  const reply = uci && play(fens[ply], uci);
  if (!reply) return undefined;
  const them = sideFor(reply.color, voiceOf(game));
  const played = uciMoves[ply] && play(fens[ply], uciMoves[ply]);
  if (!played) return `The best answer was ${reply.san}.`;
  return played.san === reply.san
    ? `${them.name} answered with ${reply.san}, the best move. ${explainLineStep(game, ply + 1, 0, 0).text}`
    : `${them.name} could have answered with ${reply.san}, but played ${played.san}.`;
};

const describeChange = (
  game: GameToExplain,
  { ply, side, winChanceBefore, winChanceAfter }: AnalysedMove
) => {
  const color = side === "white" ? "w" : "b";
  const me = sideFor(color, voiceOf(game));
  const [before, after] = [ply - 1, ply].map((at) => {
    const [line] = game.analysis.positions[at].lines;
    return line && standingFor(line, color);
  });
  if (before && after && before !== after) {
    return `${me.name} went from ${STANDINGS[before]} to ${STANDINGS[after]}.`;
  }
  const [from, to] = [winChanceBefore, winChanceAfter].map(Math.round);
  return `${me.name === "You" ? "Your" : me.own} chance of winning fell from ${from}% to ${to}%.`;
};

const describeClock = (game: GameToExplain, ply: number, about: AboutGame) => {
  const clock = readClocks(about);
  const spent = clock?.spent[ply - 1];
  const left = clock?.left[ply - 1];
  // Only the player can do something about their own time.
  if (!game.userSide || !clock || spent === undefined || left === undefined) {
    return undefined;
  }
  if (left < clock.start / 10) {
    return "You had less than a tenth of your time left, so save some for moments like this.";
  }
  if (spent > QUICK || left <= Math.max(30, clock.start / 5)) return undefined;
  const seconds = Math.max(1, Math.round(spent));
  return `You spent ${seconds === 1 ? "about a second" : `${inWords(seconds)} seconds`} on this move and had plenty of time left.`;
};

const describeFind = (
  game: GameToExplain,
  { ply, side }: AnalysedMove
): Described => {
  const { fens, analysis } = game;
  const color = side === "white" ? "w" : "b";
  const me = sideFor(color, voiceOf(game));
  const { text, reason } = explainMove(game, ply);
  const context = getContext(moveAt(game, ply));
  const before = analysis.moves[ply - 2];
  const [now] = analysis.positions[ply].lines;
  const second = secondBest(game, ply);
  const other = second && play(fens[ply - 1], second.moves[0]);

  const stands = now && standingFor(now, color);
  const otherwise = second && standingFor(second, color);
  return {
    kind: "find",
    title: text,
    happened: joined(
      before &&
        BIG.includes(before.quality) &&
        `${nameMove(game, ply - 1)} was a ${before.quality}, and ${context?.move.san} makes the most of it.`,
      reason.kind !== "checkmate" &&
        stands &&
        `It left ${me.object} ${STANDINGS[stands]}.`,
      other &&
        (otherwise === stands
          ? `The next best move, ${other.san}, was clearly weaker.`
          : `The next best move, ${other.san}, would have left ${me.object} ${STANDINGS[otherwise!]}.`)
    ),
    lesson: lessonOf(reason),
  };
};

const CAPTURES = "Start each turn with the checks and captures you have.";
const THEIR_REPLY =
  "Before you move, look at every check and capture your opponent would have next.";
const TWO_AT_ONCE =
  "Look for one move that attacks two pieces, above all with a knight or the queen.";
const COMPARE =
  "When nothing forces you, compare two or three moves before you choose.";

/** What to do next time. Said to the reader, whoever played the move. */
const LESSONS: Partial<Record<Reason["kind"], string>> = {
  // After a mistake
  stalemate:
    "When you are far ahead, check that the other king still has a move.",
  allowsMate:
    "Before you move, look at every check your opponent would have next.",
  missedMate:
    "When a king has few squares left, look at every check before anything else.",
  movedIntoAttack:
    "Before you let go of a piece, see what can take it on its new square.",
  badCapture: "Before you take something, count what protects it.",
  leftUnguarded: "Before you move a piece, see what it was protecting.",
  openedLine: "Before you move a piece, see what stands behind it.",
  leftAttacked: "After each move your opponent makes, ask what it attacks.",
  canBeTaken:
    "Before you move, check which of your pieces are attacked and what protects them.",
  allowsFork:
    "Before you move, look for a square where one piece could attack two of yours.",
  allowsPromotion:
    "When a pawn gets close to the last row, deal with it before anything else.",
  allowsTrap: "Make sure each piece has a safe square to go back to.",
  losesSoon: THEIR_REPLY,
  missedTakingBack:
    "When something of yours is taken, first look at how to take back.",
  missedCapture: CAPTURES,
  missedFork: TWO_AT_ONCE,
  missedTrap:
    "When a piece has few squares left, see if you can take them away.",
  missedPromotion:
    "When a pawn is close to the last row, first look at how to get it there.",
  missedWin: `${CAPTURES} Then look one move further.`,
  opensKing:
    "Keep the squares around your king protected, even while you attack.",
  lostCastling: "Castle before you move your king for any other reason.",
  movedKingCover:
    "Think twice before you move the pawns in front of your king.",
  missedCastling: "Castle early, before the middle of the board opens up.",
  betterMove: COMPARE,
  // After a good move
  checkmate:
    "When a king has few squares left, look at every check. One may be the last move.",
  sacrifice:
    "Giving up a piece can work when you follow the checks and captures to the end first.",
  forcesMate:
    "When a king has few squares left, look at every check before anything else.",
  takesBack:
    "When there is more than one way to take back, compare them before you choose.",
  wins: `${CAPTURES} That is how you find moves like this one.`,
  traps: "When a piece has few squares left, see if you can take them away.",
  forks: TWO_AT_ONCE,
  leavesCheck:
    "When you are in check, compare every way out before you choose one.",
  escapes: "After each move your opponent makes, ask what it attacks.",
  protects: "After each move your opponent makes, ask what it attacks.",
  attacks: "A move that attacks something leaves your opponent less choice.",
  pins: "Look for pieces that stand in line with their king or queen.",
  checks: CAPTURES,
  castles: "Castle early, before the middle of the board opens up.",
};

const lessonOf = (reason: Reason): string => {
  if (reason.kind === "missedCastling" && reason.otherSide) {
    return "Before you castle, compare how safe your king is on each side.";
  }
  return LESSONS[reason.kind] ?? FALLBACK;
};

const FALLBACK =
  "Some positions have only one good move. When it feels tense, take longer to look for it.";
