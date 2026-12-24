/**
 * Explains moves in one short sentence each, worked out from the position and
 * the engine's lines. Only `loadWording` calls a
 * server, and nothing waits for it.
 *
 * Explain a move when it is shown, not a whole game at once.
 */
import type { Color, Move, Square } from "chess.js";
import type { AnalysedPosition, EngineLine, MoveQuality } from "@/core";
import {
  getContext,
  mateFor,
  MoveContext,
  standingFor,
  winChanceLost,
} from "./context";
import { findMistake, themeOf } from "./mistakes";
import {
  attacks,
  balanceOfLine,
  materialWonInLine,
  play,
  playLine,
  turnOf,
} from "./position";
import { findKeptGuard, findPurpose, findSmallPurpose } from "./purposes";
import { toOutcomeSentence, toSentence } from "./sentences";
import type {
  Explanation,
  GameToExplain,
  MoveToExplain,
  Outcome,
  PracticeMove,
  Reason,
  TryExplanation,
  Voice,
} from "./types";

export { loadWording } from "./ai/load";
export { STORY_KEY, wordingKey } from "./ai/request";
export { findKeyMoments, type KeyMoment } from "./moments";
export { type StageReview, type StageVerdict, reviewStage } from "./stages";
export { type AboutGame, type GameSummary, summariseGame } from "./summary";
export type {
  Explanation,
  GameToExplain,
  MistakeTheme,
  PracticeMove,
  Reason,
  TryExplanation,
} from "./types";

type Wording = Pick<Voice, "opponentAsThey">;

const MISTAKES: (MoveQuality | undefined)[] = [
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

/** A move this close to the best one, in win chance, counts as finding it. */
const AS_GOOD_AS_BEST = 2;

/** The headline for the move at this ply, counted from 1. */
export const explainMove = (
  game: GameToExplain,
  ply: number,
  wording: Wording = {}
): Explanation =>
  explainPlayed(moveAt(game, ply), { ...wording, ...voiceOf(game) });

const explainPlayed = (played: MoveToExplain, voice: Voice): Explanation => {
  const context = getContext(played);
  if (!context) return say({ kind: "solid" }, turnOf(played.fen), voice);

  const { move, mover } = context;
  const { quality } = played;
  if (MISTAKES.includes(quality)) {
    const reason = findMistake(context);
    return { ...say(reason, mover, voice, move), theme: themeOf(reason) };
  }
  const reason =
    findPurpose({ ...context, quality }) ?? plainPraise(quality, context);
  return say(reason, mover, voice, move);
};

const plainPraise = (
  quality: MoveQuality | undefined,
  { move, best }: MoveContext
): Reason => {
  switch (quality) {
    case "great":
      return { kind: "onlyGoodMove" };
    case "brilliant":
    case "best":
      return { kind: "strongest" };
    case "book":
      return { kind: "bookMove" };
    case "good": {
      const san = play(move.before, best[0])?.san;
      return san
        ? { kind: "betterMove", san, slightly: true }
        : { kind: "solid" };
    }
    default:
      return findSmallPurpose(move);
  }
};

/**
 * The idea behind one of the top lines on the board before this ply: what its
 * first move does, and where the line leads. `lineIndex` 0 is the best line.
 * One ply past the end of the game asks about the last board.
 */
export const explainLine = (
  game: GameToExplain,
  ply: number,
  lineIndex: number,
  wording: Wording = {}
): Explanation => {
  const start = getStart(game, ply);
  const voice = { ...wording, ...voiceOf(game) };
  const line = start.before?.lines[lineIndex];
  return line
    ? explainIdea(start, line, voice)
    : say({ kind: "solid" }, turnOf(start.fen), voice);
};

/**
 * The note for one move while a line is played through. `step` 0 is the
 * line's first move. The last note also says how the line leaves the game.
 */
export const explainLineStep = (
  game: GameToExplain,
  ply: number,
  lineIndex: number,
  step: number,
  wording: Wording = {}
): Explanation => {
  const start = getStart(game, ply);
  const voice = { ...wording, ...voiceOf(game) };
  const mover = turnOf(start.fen);
  const line = start.before?.lines[lineIndex];
  const moves = line ? playLine(start.fen, line.moves) : [];
  const move = moves[step];
  if (!line || !move) return say({ kind: "solid" }, mover, voice);

  const reason =
    findPurpose({
      move,
      mover: move.color,
      reply: line.moves.slice(step + 1),
      previous: moves[step - 1] ?? previousOf(start),
    }) ?? findSmallPurpose(move);
  const note = say(reason, move.color, voice, move);
  const isLast = step > 0 && step === moves.length - 1;
  if (!isLast || move.san.endsWith("#")) return note;
  const { standing, mate } = outcomeOf(start.fen, line, mover);
  return addOutcome(note, { standing, mate, isOver: true }, mover, voice);
};

const explainIdea = (
  start: LineStart,
  line: EngineLine,
  voice: Voice
): Explanation => {
  const mover = turnOf(start.fen);
  const move = play(start.fen, line.moves[0]);
  if (!move) return say({ kind: "solid" }, mover, voice);

  const context = start.played && getContext(start.played);
  const isMistake = MISTAKES.includes(start.played?.quality);
  const mate = mateFor(line, mover);
  const reason =
    (context && isMistake
      ? findKeptGuard(move, findMistake(context))
      : undefined) ??
    findPurpose({
      move,
      mover,
      reply: line.moves.slice(1),
      // The line's count includes its first move.
      mateAfter: mate !== undefined && mate > 1 ? mate - 1 : undefined,
      previous: previousOf(start),
    }) ??
    findSmallPurpose(move);
  const idea = say(reason, mover, voice, move);
  if (reason.kind === "checkmate" || reason.kind === "forcesMate") return idea;
  const outcome = outcomeOf(start.fen, line, mover);
  // Taking back only evens things out, so it isn't a gain.
  if (reason.kind === "takesBack") delete outcome.wins;
  return addOutcome(idea, outcome, mover, voice);
};

const outcomeOf = (fen: string, line: EngineLine, mover: Color): Outcome => ({
  standing: standingFor(line, mover),
  mate: mateFor(line, mover),
  ...balanceOfLine(fen, line.moves, mover),
});

const addOutcome = (
  explanation: Explanation,
  outcome: Outcome,
  mover: Color,
  voice: Voice
): Explanation => ({
  ...explanation,
  text: `${explanation.text} ${toOutcomeSentence(outcome, mover, voice)}`,
});

const findGain = (
  fen: string,
  line: EngineLine,
  mover: Color
): Reason | undefined =>
  materialWonInLine(fen, line.moves, mover) >= 2
    ? { kind: "winsSoon" }
    : undefined;

/** A nudge towards the best move that doesn't give it away. */
export const getHint = (
  game: GameToExplain,
  ply: number,
  wording: Wording = {}
): Explanation => hintFor(moveAt(game, ply), { ...wording, ...voiceOf(game) });

const hintFor = (played: MoveToExplain, voice: Voice): Explanation => {
  const reason = findHint(played);
  return {
    text: toSentence(reason, turnOf(played.fen), voice),
    reason,
    // Marking any other square would point at the answer.
    squares: reason.kind === "hintGuard" ? [reason.square] : [],
  };
};

const findHint = (played: MoveToExplain): Reason => {
  const { fen, before } = played;
  const context = getContext(played);
  const best = play(fen, before.lines[0]?.moves[0] ?? "");
  if (!context || !best) return { kind: "somethingBetter" };

  const { mateBefore } = context;
  if (mateBefore !== undefined && mateBefore > 0) return { kind: "hintMate" };

  const mistake = findMistake(context);
  const kept = findKeptGuard(best, mistake);
  if (kept?.kind === "keepsGuard") {
    return { kind: "hintGuard", square: kept.square };
  }
  if (mistake.kind === "allowsMate") return { kind: "hintStopMate" };

  const purpose = findPurpose({
    move: best,
    mover: best.color,
    reply: before.lines[0].moves.slice(1),
    previous: context.previous,
  });
  switch (purpose?.kind) {
    case "wins":
    case "takesBack":
      return { kind: "hintCapture" };
    case "forks":
      return { kind: "hintFork" };
    case "escapes":
    case "protects":
      return { kind: "hintUnderAttack" };
  }
  if (best.san.endsWith("+")) return { kind: "hintCheck" };
  return { kind: "hintPiece", piece: best.piece };
};

/**
 * Judges a move tried in "Try the best move" in place of the one at this ply.
 * `after` is the engine's reading of the board after the tried move, made with
 * the same preset as the game. Never names the best move.
 */
export const explainTry = (
  game: GameToExplain,
  ply: number,
  triedMove: string,
  after: AnalysedPosition,
  wording: Wording = {}
): TryExplanation => {
  const played = moveAt(game, ply);
  const voice = { ...wording, ...voiceOf(game) };
  const mover = turnOf(played.fen);
  const tried = { ...played, move: triedMove, after };
  const context = getContext(tried);
  if (!context || !after.lines.length) {
    return { ...say({ kind: "somethingBetter" }, mover, voice), found: false };
  }

  const { move, best, reply, mateBefore = 0, mateAfter = 0 } = context;
  const lost = winChanceLost(played.before, after, mover);
  const lostTheMate = mateBefore > 0 && mateAfter <= 0;
  // Playing the game's own move again isn't finding a better one.
  const isClose =
    lost <= AS_GOOD_AS_BEST && !lostTheMate && triedMove !== played.move;

  if (triedMove === best[0] || isClose || move.san.endsWith("#")) {
    const line = { ...after.lines[0], moves: [triedMove, ...reply] };
    const original = getContext(played);
    const reason = (original && findKeptGuard(move, findMistake(original))) ??
      findPurpose(context) ??
      findGain(played.fen, line, mover) ?? { kind: "strongest" };
    return { ...say(reason, mover, voice, move), found: true };
  }

  const reason = withoutAnswer(findMistake(context));
  return {
    ...say(reason, mover, voice, move),
    theme: themeOf(reason),
    found: false,
  };
};

/** Swaps a reason that would give the best move away for a vaguer one. */
const withoutAnswer = (reason: Reason): Reason => {
  switch (reason.kind) {
    case "missedMate":
      return { kind: "hintMate" };
    case "missedTakingBack":
    case "missedCapture":
      return { kind: "hintCapture" };
    case "missedFork":
      return { kind: "hintFork" };
    case "missedTrap":
    case "missedPromotion":
    case "missedWin":
    case "missedCastling":
    case "betterMove":
      return { kind: "somethingBetter" };
    default:
      return reason;
  }
};

const MIN_LOSS_TO_PRACTISE = 10;
/** Below this win chance, one better move would not have changed much. */
const HOPELESS = 15;
/** Only the biggest mistakes are looked at closely, to keep the page quick. */
const LOOK_CLOSELY = 15;

/**
 * Picks the most useful mistakes to practise again, biggest first. Prefers
 * mistakes with a clear cause, of different kinds, from different games.
 * Slow enough over a month of games to belong in a web worker.
 */
export const pickPracticeMoves = (
  games: GameToExplain[],
  count = 3,
  wording: Wording = { opponentAsThey: true }
): PracticeMove[] => {
  const candidates = games
    .flatMap(findCandidates)
    .sort((a, b) => b.lost - a.lost)
    .slice(0, Math.max(LOOK_CLOSELY, count))
    .map((candidate) => {
      const context = getContext(candidate.played);
      return { ...candidate, theme: context && themeOf(findMistake(context)) };
    })
    .sort((a, b) => Number(!a.theme) - Number(!b.theme) || b.lost - a.lost);

  const picked: typeof candidates = [];
  // Relax one wish at a time until there are enough.
  for (const [sameGame, sameTheme] of [
    [false, false],
    [false, true],
    [true, true],
  ]) {
    for (const candidate of candidates) {
      if (picked.length >= count) break;
      const { game, theme } = candidate;
      if (picked.includes(candidate)) continue;
      if (!sameGame && picked.some((p) => p.game === game)) continue;
      if (!sameTheme && picked.some((p) => p.theme === theme)) continue;
      picked.push(candidate);
    }
  }

  return picked.map((candidate) => toPracticeMove(candidate, wording));
};

interface Candidate {
  game: GameToExplain;
  ply: number;
  played: MoveToExplain;
  /** Win chance given away, in percentage points. */
  lost: number;
}

const findCandidates = (game: GameToExplain): Candidate[] =>
  game.analysis.moves.flatMap(({ ply, side, ...chances }) => {
    const lost = chances.winChanceBefore - chances.winChanceAfter;
    if (side !== game.userSide) return [];
    if (chances.winChanceBefore < HOPELESS) return [];
    if (lost < MIN_LOSS_TO_PRACTISE) return [];

    const played = moveAt(game, ply);
    const best = played.before.lines[0]?.moves[0];
    if (!best || best === played.move) return [];
    return [{ game, ply, played, lost }];
  });

const toPracticeMove = (
  { game, ply, played, lost }: Candidate,
  wording: Wording
): PracticeMove => {
  const voice = { ...wording, ...voiceOf(game) };
  const { fen, move } = played;
  const [line] = played.before.lines;
  // It cost enough to be a mistake, whatever label the move was given.
  const mistake: MoveToExplain = { ...played, quality: "mistake" };

  return {
    gameId: game.analysis.gameId,
    ply,
    fen,
    side: turnOf(fen) === "w" ? "white" : "black",
    playedMove: move,
    playedSan: play(fen, move)!.san,
    bestMove: line.moves[0],
    bestSan: play(fen, line.moves[0])!.san,
    winChanceLost: lost,
    hint: hintFor(mistake, voice),
    whyBad: explainPlayed(mistake, voice),
    whyBest: explainIdea(
      {
        fen,
        before: played.before,
        played: mistake,
        previous: played.previous,
      },
      line,
      voice
    ),
  };
};

const voiceOf = ({ userSide }: GameToExplain): Voice =>
  userSide ? { player: userSide === "white" ? "w" : "b" } : {};

/** A board that lines start from, and the move played there if there was one. */
interface LineStart {
  fen: string;
  before?: AnalysedPosition;
  played?: MoveToExplain;
  previous?: MoveToExplain["previous"];
}

const getStart = (game: GameToExplain, ply: number): LineStart => ({
  fen: game.fens[ply - 1],
  before: game.analysis.positions[ply - 1],
  // The board after the last move has lines, but no move was played there.
  played:
    game.uciMoves[ply - 1] && game.analysis.positions[ply]
      ? moveAt(game, ply)
      : undefined,
  previous: getPrevious(game, ply),
});

const previousOf = ({ previous }: LineStart): Move | undefined =>
  previous && play(previous.fen, previous.move);

const getPrevious = ({ fens, uciMoves }: GameToExplain, ply: number) =>
  ply > 1 ? { fen: fens[ply - 2], move: uciMoves[ply - 2] } : undefined;

export const moveAt = (game: GameToExplain, ply: number): MoveToExplain => {
  const { fens, uciMoves, analysis } = game;
  return {
    fen: fens[ply - 1],
    move: uciMoves[ply - 1],
    before: analysis.positions[ply - 1],
    after: analysis.positions[ply],
    quality: analysis.moves[ply - 1]?.quality,
    previous: getPrevious(game, ply),
  };
};

/**
 * From the piece that does the work to each square the reason is about, on the
 * board after the move. For arrows.
 */
export const pointsAt = (
  after: string,
  uci: string,
  { reason, squares }: Explanation
): { from: Square; to: Square }[] => {
  const to = uci.slice(2, 4) as Square;
  const from = reason.kind === "keepsGuard" ? reason.guard.square : to;
  return squares
    .filter((square) => attacks(after, from, square))
    .map((square) => ({ from, to: square }));
};

const say = (
  reason: Reason,
  mover: Color,
  voice: Voice,
  move?: Move
): Explanation => ({
  text: toSentence(reason, mover, voice),
  reason,
  squares: squaresOf(reason, move),
});

/** The pieces and squares the sentence is about, or else the move itself. */
const squaresOf = (reason: Reason, move: Move | undefined): Square[] => {
  const squares: Square[] = [];
  if ("square" in reason && reason.square) squares.push(reason.square);
  if ("piece" in reason && typeof reason.piece === "object") {
    squares.push(reason.piece.square);
  }
  if ("targets" in reason) squares.push(...reason.targets.map((t) => t.square));
  if ("to" in reason && typeof reason.to === "object") {
    squares.push(reason.to.square);
  }
  if (!squares.length && move) squares.push(move.to);
  return [...new Set(squares)];
};
