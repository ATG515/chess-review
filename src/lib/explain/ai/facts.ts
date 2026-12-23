import { Chess, type Color, type Move, type Square } from "chess.js";
import type { AnalysedMove, EngineLine } from "@/core";
import { standingFor } from "../context";
import { explainLine, explainLineStep, explainMove } from "../index";
import { other, play, playLine } from "../position";
import { NAMES, midSentence, sideFor, toStandingClause } from "../sentences";
import {
  type AboutGame,
  costlyMoves,
  describeEnding,
  findTurningPoint,
  nameMove,
  standingAt,
} from "../summary";
import type { GameToExplain, Voice } from "../types";
import {
  describeBoard,
  describeContact,
  describeLetGo,
  describeReach,
  piecesInDanger,
} from "./board";
import type { WordingItem, WordingRequest } from "./request";

const REPLY_LENGTH = 5;
const BETTER_LENGTH = 4;

/** Plays the moves again. Throws when one isn't legal. */
export const toGame = (request: WordingRequest): GameToExplain => {
  const { startFen, uciMoves, userSide, lines, qualities, chances } = request;
  const chess = new Chess(startFen);
  const fens = [chess.fen()];
  for (const uci of uciMoves) {
    chess.move(uci);
    fens.push(chess.fen());
  }
  return {
    fens,
    uciMoves,
    userSide,
    analysis: {
      gameId: "pgn:wording",
      preset: "standard",
      version: 0,
      analysedAt: "",
      accuracy: { white: 0, black: 0 },
      positions: fens.map((_, ply) => ({
        lines: lines[ply] ?? [
          { moves: [], depth: 0, whiteWinChance: chances[ply] },
        ],
      })),
      moves: uciMoves.map((_, i): AnalysedMove => {
        const isWhite = fens[i].split(" ")[1] === "w";
        const mine = (chance: number) => (isWhite ? chance : 100 - chance);
        return {
          ply: i + 1,
          side: isWhite ? "white" : "black",
          quality: qualities[i + 1] ?? "good",
          winChanceBefore: mine(chances[i]),
          winChanceAfter: mine(chances[i + 1]),
        };
      }),
    },
  };
};

const voiceOf = ({ userSide }: GameToExplain): Voice =>
  userSide ? { player: userSide === "white" ? "w" : "b" } : {};

/**
 * Everything the model may use about one item, worked out here. Its text is
 * later held against these same words, so each piece is named with its owner.
 */
export const factsFor = (game: GameToExplain, item: WordingItem): string =>
  item.kind === "find" ? factsOfFind(game, item) : factsOfMistake(game, item);

const factsOfMistake = (game: GameToExplain, { ply }: WordingItem): string => {
  const { fens, uciMoves, analysis } = game;
  const voice = voiceOf(game);
  const played = play(fens[ply - 1], uciMoves[ply - 1])!;
  const [best] = analysis.positions[ply - 1].lines;
  const better = play(fens[ply - 1], best.moves[0]);
  const me = sideFor(played.color, voice);
  const headline = explainMove(game, ply);
  // The pieces the mistake is about, and those that hang because of it.
  const squares = new Set<Square>([
    ...headline.squares,
    ...piecesInDanger(played.after, played.color)
      .slice(0, 2)
      .map(({ square }) => square),
  ]);
  const contacts = [...squares].flatMap(
    (square) => describeContact(played.after, square, voice) ?? []
  );
  const gains = sideFor(other(played.color), voice);
  return [
    `THE MISTAKE: ${me.name} played ${played.san}. It hurts ${me.object} and helps ${gains.object}.`,
    `Board before it: ${describeBoard(fens[ply - 1], played.color, voice)}`,
    describeMove(played, voice),
    describeReach(played, voice),
    describeLetGo(played, voice),
    `Main problem: ${headline.text}`,
    ...contacts,
    `What ${midSentence(gains)} can now do:`,
    ...describeLine(game, ply + 1, REPLY_LENGTH),
    ...(better
      ? [
          `BETTER WAS ${better.san}:`,
          describeMove(better, voice),
          describeReach(better, voice),
          `Its point: ${explainLine(game, ply, 0).text}`,
          `After ${better.san}, play could go:`,
          ...describeLine(game, ply, BETTER_LENGTH).slice(1),
        ]
      : []),
    describeChange(game, ply, played.color),
  ]
    .filter(Boolean)
    .join("\n");
};

const factsOfFind = (game: GameToExplain, { ply }: WordingItem): string => {
  const { fens, uciMoves, analysis } = game;
  const voice = voiceOf(game);
  const fen = fens[ply - 1];
  const played = play(fen, uciMoves[ply - 1])!;
  const [best, second] = analysis.positions[ply - 1].lines;
  const me = sideFor(played.color, voice);
  const other = second && play(fen, second.moves[0]);
  const danger = piecesInDanger(fen, played.color)
    .slice(0, 2)
    .flatMap(({ square }) => describeContact(fen, square, voice) ?? []);
  return [
    `A GOOD MOVE: ${me.name} played ${played.san}, the best move.`,
    `Board before it: ${describeBoard(fen, played.color, voice)}`,
    ...danger,
    describeMove(played, voice),
    describeReach(played, voice),
    `Its point: ${explainLine(game, ply, 0).text}`,
    `After ${played.san}, play could go:`,
    ...describeLine(game, ply, REPLY_LENGTH).slice(1),
    other
      ? `The next best move was ${other.san}, and then ${standing(second, played.color, voice)}. With ${played.san}, ${standing(best, played.color, voice)}.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const standing = (line: EngineLine, color: Color, voice: Voice) =>
  toStandingClause(standingFor(line, color), sideFor(color, voice));

const describeChange = (game: GameToExplain, ply: number, color: Color) => {
  const voice = voiceOf(game);
  const [before, after] = [ply - 1, ply].map((at) =>
    standing(game.analysis.positions[at].lines[0], color, voice)
  );
  return before === after ? "" : `Before the move: ${before}. Now: ${after}.`;
};

const describeLine = (
  game: GameToExplain,
  ply: number,
  count: number
): string[] => {
  const voice = voiceOf(game);
  const line = game.analysis.positions[ply - 1]?.lines[0];
  if (!line) return [];
  return playLine(game.fens[ply - 1], line.moves)
    .slice(0, count)
    .map((move, step) => {
      // The note on a line's last move also sums the line up.
      const isEnd = step === line.moves.length - 1;
      const { text, reason } = explainLineStep(game, ply, 0, step);
      const adds = !isEnd && !SAID_ALREADY.has(reason.kind);
      return describeMove(move, voice) + (adds ? ` ${text}` : "");
    });
};

/** Reasons that only repeat what `describeMove` says. */
const SAID_ALREADY = new Set([
  "goesTo",
  "takes",
  "castles",
  "checks",
  "checkmate",
  "promotes",
  "solid",
]);

const describeMove = (move: Move, voice: Voice): string => {
  const own = (color: Color) => sideFor(color, voice).own;
  const me = sideFor(move.color, voice);
  const isCastle = move.isKingsideCastle() || move.isQueensideCastle();

  let text = isCastle
    ? `${me.name} ${me.verb("castle", "castles")}`
    : `${own(move.color)} ${NAMES[move.piece]} on ${move.from} `;
  if (!isCastle) {
    text += move.captured
      ? `takes ${own(other(move.color))} ${NAMES[move.captured]} on ${move.to}`
      : `goes to ${move.to}`;
  }
  if (move.promotion) text += ` and becomes a ${NAMES[move.promotion]}`;
  if (move.san.endsWith("#")) text += ", which is checkmate";
  else if (move.san.endsWith("+")) text += ", giving check";
  return `- ${move.san}: ${text}.`;
};

/** What the best reply to a mistake does. */
const describeReply = (game: GameToExplain, ply: number): string => {
  const [reply] = describeLine(game, ply + 1, 1);
  return reply ? ` The answer to it: ${reply.slice(2)}` : "";
};

const KEY_MOMENTS = 6;

/** The whole game, for its summary. */
export const factsOfGame = (game: GameToExplain, about: AboutGame): string => {
  const { uciMoves, analysis, userSide } = game;
  const me = userSide ? "you were" : "White was";
  const last = uciMoves.length;

  const stretches: { from: number; to: number; standing: string }[] = [];
  let from = 1;
  // The last board is the result, not how the game stood.
  for (let ply = 2; ply <= last; ply++) {
    if (ply < last && standingAt(game, ply) === standingAt(game, from)) {
      continue;
    }
    const standing = standingAt(game, from);
    const previous = stretches[stretches.length - 1];
    if (previous?.standing === standing) previous.to = ply - 1;
    // Any shorter is only one move and its answer.
    else if (ply - from >= 3) stretches.push({ from, to: ply - 1, standing });
    from = ply;
  }

  const lostAt = (ply: number) => {
    const move = analysis.moves[ply - 1];
    return move.winChanceBefore - move.winChanceAfter;
  };
  const moments = analysis.moves
    .map(({ ply }) => ply)
    .filter((ply) => lostAt(ply) >= 15)
    .sort((a, b) => lostAt(b) - lostAt(a))
    .slice(0, KEY_MOMENTS)
    .sort((a, b) => a - b)
    .map((ply) => {
      const { side, quality } = analysis.moves[ply - 1];
      const who =
        side === userSide ? "you" : side === "white" ? "White" : "Black";
      // Without its lines, only the kind of mistake is known.
      const why = analysis.positions[ply].lines[0]?.moves.length
        ? ` ${explainMove(game, ply).text}${describeReply(game, ply)}`
        : "";
      return `- ${nameMove(game, ply)}, a ${quality} by ${who}.${why} Then ${me} ${standingAt(game, ply)}.`;
    });
  const turn = findTurningPoint(game, about);
  const costly = userSide ? costlyMoves(game, about) : [];
  const quick = costly.filter(({ spent }) => (spent ?? 99) <= 5).length;
  return [
    userSide
      ? `You played ${userSide === "white" ? "White" : "Black"}.`
      : "A game between two other players.",
    describeEnding(game, about) ?? "The game has no result.",
    ...stretches.map(
      ({ from, to, standing }) =>
        `Moves ${numberOf(game, from)} to ${numberOf(game, to)}: ${me} mostly ${standing}.`
    ),
    ...(moments.length ? ["Big moments:", ...moments] : []),
    turn
      ? `The move that turned the game for good: ${nameMove(game, turn)}.`
      : "",
    quick > 1
      ? `You played ${quick} of your ${costly.length} costliest moves in 5 seconds or less.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const numberOf = ({ fens }: GameToExplain, ply: number) =>
  Number(fens[ply - 1].split(" ")[5]);
