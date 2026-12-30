import { Chess, type Move } from "chess.js";
import type { AnalysedPosition, MoveQuality, Side } from "@/core";
import {
  boardKey,
  chanceOf,
  type EndgameEnd,
  type EndgameEnding,
  type EndgameMistake,
  type EndgamePosition,
  type EndgameState,
  type EndgameSummary,
  type EndgameWords,
  findFact,
  findNote,
  keepsGoal,
  type Verdict,
} from "@/lib/endgames";
import { explainMove, type GameToExplain, type Reason } from "@/lib/explain";
import type { EndgameDifficulty } from "@/ui";

type Goal = EndgameSummary["goal"];

export const nameOf = (side: Side) => (side === "white" ? "White" : "Black");

export const otherSide = (side: Side): Side =>
  side === "white" ? "black" : "white";

/** The player always moves first. */
export const sideOf = (fen: string): Side =>
  fen.split(" ")[1] === "b" ? "black" : "white";

/** "3.Kd5", "3…Kd7". `ply` counts from 1. */
export const labelOf = (start: Side, ply: number, san: string) => {
  const index = ply - 1 + (start === "black" ? 1 : 0);
  return `${Math.floor(index / 2) + 1}${index % 2 ? "…" : "."}${san}`;
};

/** The board after these moves, or the start if they don't fit any more. */
export const boardAfter = (fen: string, moves: string[]) => {
  try {
    const chess = new Chess(fen);
    moves.forEach((uci) => chess.move(uci));
    return chess.fen();
  } catch {
    return fen;
  }
};

/** Which of the player's moves this is. */
export const ownMoveNumber = (ply: number) => Math.ceil(ply / 2);

export const GOAL: Record<Goal, string> = {
  win: "Win",
  draw: "Hold the draw",
};

export const DIFFICULTY: Record<
  EndgameSummary["difficulty"],
  EndgameDifficulty
> = { 1: "easy", 2: "intermediate", 3: "difficult" };

export const GOAL_TAG: Record<Goal, string> = {
  win: "Goal: win",
  draw: "Goal: hold the draw",
};

/** What is enough to pass. */
export const goalText = ({ goal, holdFor, side }: EndgamePosition): string => {
  const them = nameOf(otherSide(side));
  if (goal === "draw") {
    return `Hold on for ${holdFor} moves, or reach a draw sooner.`;
  }
  return `Checkmate ${them}’s king.`;
};

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** How the player stands before the first move. */
export const invite = ({
  fen,
  goal,
  side,
}: EndgamePosition): { first: string; second: string } => {
  if (goal === "win") {
    return { first: "It’s your move,", second: "and you can win." };
  }
  const behind = new Chess(fen)
    .board()
    .flat()
    .reduce((sum, piece) => {
      if (!piece) return sum;
      return sum + (piece.color === side[0] ? -1 : 1) * VALUE[piece.type];
    }, 0);
  return {
    first:
      behind === 1
        ? "You’re a pawn down,"
        : behind > 1
          ? "You’re behind,"
          : "You can’t win this,",
    second: "but you can draw.",
  };
};

/** Only what is true of the move itself. The rest praises or blames too much. */
const GOOD_REASONS: Reason["kind"][] = [
  "checkmate",
  "promotes",
  "takesBack",
  "wins",
  "traps",
  "forks",
  "leavesCheck",
  "escapes",
  "protects",
  "pins",
  "attacks",
  "attacksPawn",
];

const BAD_REASONS: Reason["kind"][] = [
  "stalemate",
  "allowsMate",
  "movedIntoAttack",
  "badCapture",
  "leftUnguarded",
  "openedLine",
  "leftAttacked",
  "canBeTaken",
  "allowsFork",
  "allowsPromotion",
];

/** What the explanations can prove about the move, if that is worth saying. */
const explain = (
  move: Move,
  isMistake: boolean,
  before: AnalysedPosition | undefined,
  after: AnalysedPosition | undefined
): string | undefined => {
  if (!before || !after) return undefined;
  const side = move.color === "w" ? "white" : "black";
  const quality: MoveQuality = isMistake ? "mistake" : "excellent";
  const game: GameToExplain = {
    fens: [move.before, move.after],
    uciMoves: [move.lan],
    userSide: side,
    analysis: {
      gameId: "pgn:endgame",
      preset: "standard",
      version: 0,
      analysedAt: "",
      accuracy: { white: 0, black: 0 },
      positions: [before, after],
      moves: [{ ply: 1, side, quality, winChanceBefore: 0, winChanceAfter: 0 }],
    },
  };
  const { text, reason } = explainMove(game, 1);
  const allowed = isMistake ? BAD_REASONS : GOOD_REASONS;
  return allowed.includes(reason.kind) ? text : undefined;
};

const describeGood = (
  move: Move,
  goal: Goal,
  readings: EndgameState["readings"]
): EndgameWords => {
  const fact = findFact(move);
  if (fact) return fact;
  return {
    first: "This move",
    second: goal === "win" ? "keeps the win." : "holds the draw.",
    text:
      explain(move, false, readings[move.before], readings[move.after]) ??
      (goal === "win"
        ? "You’re still winning."
        : "The position is still a draw."),
  };
};

/** The other side's move that shows why it was a mistake. */
export const findPunishment = (
  move: Move,
  note: EndgameMistake | undefined,
  readings: EndgameState["readings"]
): Move | undefined => {
  const reply = note?.punishedBy[0] ?? readings[move.after]?.lines[0]?.moves[0];
  try {
    return reply ? new Chess(move.after).move(reply) : undefined;
  } catch {
    return undefined;
  }
};

/** Below this, the player isn't drawing any more. */
const LOSING = 30;

const describeMistake = (
  move: Move,
  goal: Goal,
  readings: EndgameState["readings"],
  end: EndgameEnding | undefined
): EndgameWords => {
  const side = move.color === "w" ? "white" : "black";
  const them = nameOf(otherSide(side));
  const lost = {
    first: goal === "win" ? "The win" : "The draw",
    second: "slips away.",
  };
  const board = new Chess(move.after);
  if (board.isStalemate()) {
    return {
      ...lost,
      text: `That’s stalemate. ${them} isn’t in check and has no legal move, so it’s a draw.`,
    };
  }
  if (end === "repetition") {
    return {
      ...lost,
      text: "The same board came up for the third time, and that makes it a draw.",
    };
  }
  if (end === "fifty-moves") {
    return {
      ...lost,
      text: "Fifty moves went by without a capture or a pawn move, and that makes it a draw.",
    };
  }
  if (board.isDraw()) return { ...lost, text: "That makes it a draw." };

  const after = readings[move.after];
  const reason = explain(move, true, readings[move.before], after);
  const reply = findPunishment(move, undefined, readings)?.san;
  const isLosing = !!after && chanceOf(after, side) < LOSING;
  const result =
    goal === "draw" || isLosing
      ? `${them} can win now${reply ? `, starting with ${reply}` : ""}.`
      : reply
        ? `This was a win. Now ${reply} holds the draw.`
        : "This was a win. Now it’s a draw.";
  return { ...lost, text: reason ? `${reason} ${result}` : result };
};

/** One of the player's moves, in words. */
export const describeMove = (
  move: Move,
  verdict: Verdict,
  goal: Goal,
  readings: EndgameState["readings"]
): EndgameWords => {
  switch (verdict.kind) {
    case "detour":
      return {
        first: "You can still win,",
        second: "but you’ve been here.",
        text: "The same board came up before. Look for a move that brings you further.",
      };
    case "good":
      return verdict.note?.say ?? describeGood(move, goal, readings);
    case "mistake":
      return (
        verdict.note?.say ?? describeMistake(move, goal, readings, verdict.end)
      );
  }
};

const PIECE = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/**
 * The engine's move. It doesn't know which boards came up before, so another
 * move that keeps the goal comes first if this one goes back to such a board, or
 * expects a reply that does. Letting a board come up for the third time is worse,
 * whatever the reply, because that makes it a draw.
 */
const pickMove = (
  { goal, side }: EndgamePosition,
  fen: string,
  reading: AnalysedPosition | undefined,
  earlier: string[]
): string | undefined => {
  if (!reading) return undefined;
  const seen = new Map<string, number>();
  for (const board of earlier) {
    const key = boardKey(board);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const timesSeen = (board: string) => seen.get(boardKey(board)) ?? 0;
  const goesBack = ([move, reply]: string[]) => {
    const chess = new Chess(fen);
    chess.move(move);
    if (timesSeen(chess.fen())) return true;
    return chess
      .moves({ verbose: true })
      .some(({ lan, after }) => timesSeen(after) > (lan === reply ? 0 : 1));
  };
  const draws = ([move]: string[]) => {
    const chess = new Chess(fen);
    chess.move(move);
    return [
      chess.fen(),
      ...chess.moves({ verbose: true }).map(({ after }) => after),
    ].some((board) => timesSeen(board) > 1);
  };
  const lines = reading.lines.filter(
    (line) =>
      line.moves[0] && keepsGoal(goal, chanceOf({ lines: [line] }, side))
  );
  const line =
    lines.find(({ moves }) => !goesBack(moves)) ??
    lines.find(({ moves }) => !draws(moves)) ??
    reading.lines[0];
  return line?.moves[0];
};

/** The best move and a nudge towards it. Undefined until the engine knows. */
export const findHelp = (
  position: EndgamePosition,
  fen: string,
  readings: EndgameState["readings"],
  /** The boards that came up before this one. */
  earlier: string[] = []
): { move: Move; hint: EndgameWords; best: EndgameWords } | undefined => {
  const note = findNote(position, fen);
  const good = note?.good[0];
  const wanted = good?.san ?? pickMove(position, fen, readings[fen], earlier);
  if (!wanted) return undefined;
  const move = new Chess(fen).move(wanted);
  return {
    move,
    hint: {
      first: "Look at",
      second: `your ${PIECE[move.piece]}.`,
      text:
        note?.hint ??
        (position.goal === "win"
          ? "One of its moves keeps the win."
          : "One of its moves holds the draw."),
    },
    best: good?.say ?? describeGood(move, position.goal, readings),
  };
};

const count = (moves: number) => `${moves} ${moves === 1 ? "move" : "moves"}`;

/** How a game ended, for the player. */
export const describeEnd = (
  { how, passed }: EndgameEnd,
  { goal, side }: Pick<EndgamePosition, "goal" | "side">,
  moves: number
): EndgameWords => {
  const them = nameOf(otherSide(side));
  if (passed) {
    const text = {
      held: `You held on for ${count(moves)}, and it’s still a draw.`,
      checkmate: `Checkmate, in ${count(moves)}.`,
      stalemate: "You reached stalemate, so it’s a draw.",
      repetition: "The same board came up three times, so it’s a draw.",
      "insufficient-material":
        "Nobody has enough pieces left to give checkmate, so it’s a draw.",
      "fifty-moves":
        "Fifty moves went by without a capture or a pawn move, so it’s a draw.",
      resigned: "",
    }[how];
    return goal === "win"
      ? { first: "You won it", second: "on your own.", text }
      : { first: "You held the draw", second: "on your own.", text };
  }
  const lost = goal === "win" ? "The win" : "The draw";
  switch (how) {
    case "resigned":
      return {
        first: "You stopped",
        second: "before the goal.",
        text: "Nothing is lost. Have another go when you like.",
      };
    case "checkmate":
      return {
        first: "Checkmate,",
        second: `and ${them} wins.`,
        text: `It lasted ${count(moves)}.`,
      };
    case "repetition":
      return {
        first: lost,
        second: "went round in circles.",
        text: "The same board came up three times, which makes it a draw.",
      };
    case "fifty-moves":
      return {
        first: lost,
        second: "took too long.",
        text: "After fifty moves without a capture or a pawn move, it’s a draw.",
      };
    case "stalemate":
      return {
        first: "Stalemate,",
        second: "so it’s a draw.",
        text: `${them} isn’t in check, but has no legal move.`,
      };
    default:
      return {
        first: lost,
        second: "is gone.",
        text: "Nobody has enough pieces left to give checkmate.",
      };
  }
};
