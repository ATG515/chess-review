import { Chess, type Color, type Move } from "chess.js";
import type { AnalysedMove, EngineLine } from "@/core";
import { standingFor } from "../context";
import { explainLine, explainLineStep, explainMove } from "../index";
import { playLine } from "../position";
import { NAMES, sideFor, toStandingClause } from "../sentences";
import type { GameToExplain, Voice } from "../types";
import type { WordingItem, WordingRequest } from "./request";

/** The moves of a line that the model is told about. */
const LINE_LENGTH = 6;
const REPLY_LENGTH = 3;

/** Plays the moves again. Throws when one isn't legal. */
export const toGame = (request: WordingRequest): GameToExplain => {
  const { startFen, uciMoves, userSide, lines, qualities } = request;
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
        lines: lines[ply] ? [lines[ply]] : [],
      })),
      moves: uciMoves.map(
        (_, i) => ({ ply: i + 1, quality: qualities[i + 1] }) as AnalysedMove
      ),
    },
  };
};

/**
 * Everything the model may use about one item, worked out here. Its text is
 * later held against these same words, so each piece is named with its owner.
 */
export const factsFor = (game: GameToExplain, item: WordingItem): string => {
  const { fens, uciMoves, analysis, userSide } = game;
  const { kind, ply } = item;
  const voice: Voice = userSide
    ? { player: userSide === "white" ? "w" : "b" }
    : {};
  const fen = fens[ply - 1];
  const best = analysis.positions[ply - 1].lines[0];
  const steps = (from: number, count: number) =>
    describeLine(game, from, count, voice);

  if (kind === "line") {
    return [
      "A good line of moves:",
      ...steps(ply, LINE_LENGTH),
      `Summary: ${explainLine(game, ply, 0).text}`,
    ].join("\n");
  }

  const [played] = playLine(fen, [uciMoves[ply - 1]]);
  const me = sideFor(played.color, voice);
  const stands = (line: EngineLine) =>
    toStandingClause(standingFor(line, played.color), me);
  const [reply] = analysis.positions[ply].lines;
  const quality = analysis.moves[ply - 1].quality;
  return [
    `${me.name} played a move that was ${quality === "inaccuracy" ? "an" : "a"} ${quality}:`,
    describeMove(played, voice),
    `What was wrong: ${explainMove(game, ply).text}`,
    "What can follow:",
    ...steps(ply + 1, REPLY_LENGTH),
    // Only the move itself. Told more, the model offers a later move of the
    // line as if it could have been played at once.
    "The better move was:",
    ...steps(ply, 1),
    `What it leads to: ${explainLine(game, ply, 0).text}`,
    // Only when it says something: a small slip can leave both the same.
    ...(stands(best) === stands(reply)
      ? []
      : [`Before the move: ${stands(best)}. After it: ${stands(reply)}.`]),
  ].join("\n");
};

const describeLine = (
  game: GameToExplain,
  ply: number,
  count: number,
  voice: Voice
): string[] => {
  const line = game.analysis.positions[ply - 1]?.lines[0];
  if (!line) return [];
  return playLine(game.fens[ply - 1], line.moves)
    .slice(0, count)
    .flatMap((move, step) => {
      // The note on a line's last move also sums the line up.
      const isEnd = step === line.moves.length - 1;
      const { text, reason } = explainLineStep(game, ply, 0, step);
      const adds = !isEnd && !SAID_ALREADY.has(reason.kind);
      const facts = describeMove(move, voice) + (adds ? ` ${text}` : "");
      // A quiet move further on says little, and gets called the point of it.
      const isQuiet = !adds && !move.captured && !/[+#=O]/.test(move.san);
      return step > 0 && isQuiet ? [] : [facts];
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
  const other: Color = move.color === "w" ? "b" : "w";
  const isCastle = move.isKingsideCastle() || move.isQueensideCastle();

  let text = isCastle
    ? `${me.name} ${me.verb("castle", "castles")}`
    : `${own(move.color)} ${NAMES[move.piece]} on ${move.from} `;
  if (!isCastle) {
    text += move.captured
      ? `takes ${own(other)} ${NAMES[move.captured]} on ${move.to}`
      : `goes to ${move.to}`;
  }
  if (move.promotion) text += ` and becomes a ${NAMES[move.promotion]}`;
  if (move.san.endsWith("#")) text += ", which is checkmate";
  else if (move.san.endsWith("+")) text += ", giving check";
  return `- ${move.san}: ${text}.`;
};
