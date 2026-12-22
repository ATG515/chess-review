import { Chess, DEFAULT_POSITION, validateFen } from "chess.js";
import type { Side } from "@/core";

export type StartPositionProblem =
  | "empty"
  | "missingPart"
  | "unreadable"
  | "kings"
  | "pawns"
  | "tooManyPieces"
  | "wrongSideInCheck"
  | "gameOver";

export type StartPositionResult =
  | { ok: true; fen: string; sideToMove: Side }
  | { ok: false; problem: StartPositionProblem; message: string };

const MESSAGES: Record<StartPositionProblem, string> = {
  empty: "Paste a position or a game.",
  missingPart: "Part of the position is missing.",
  unreadable: "This isn't a position or a game we can read.",
  kings: "Each side needs exactly one king.",
  pawns: "Pawns can't be on the first or last row.",
  tooManyPieces: "One side has too many pieces.",
  wrongSideInCheck: "The side that just moved is still in check.",
  gameOver: "The game is already over in this position.",
};

const problem = (name: StartPositionProblem): StartPositionResult => ({
  ok: false,
  problem: name,
  message: MESSAGES[name],
});

/** "Move 1": the usual starting position. */
export const NORMAL_START = DEFAULT_POSITION;

/**
 * Reads a pasted position (FEN) or game (PGN). A game starts from its last
 * position. Only positions the engine can safely play from are accepted.
 */
export const readStartPosition = (text: string): StartPositionResult => {
  const input = text.trim();
  if (!input) return problem("empty");

  return looksLikeFen(input) ? readFen(input) : readPgn(input);
};

const looksLikeFen = (input: string) =>
  !input.startsWith("[") &&
  !input.includes("\n") &&
  /^[1-8pnbrqk]+(\/|$)/i.test(input.split(/\s+/)[0]);

const readFen = (input: string): StartPositionResult => {
  const [board, turn = "w", castling = "-", enPassant = "-", half, full] =
    input.split(/\s+/);

  const rows = board.split("/");
  if (rows.some((row) => !/^[1-8pnbrqk]*$/i.test(row))) {
    return problem("unreadable");
  }
  const widths = rows.map(rowWidth);
  if (rows.length > 8 || widths.some((width) => width > 8)) {
    return problem("unreadable");
  }
  if (rows.length < 8 || widths.some((width) => width < 8)) {
    return problem("missingPart");
  }

  for (const side of ["w", "b"] as const) {
    const pieces = [...board].filter((char) =>
      side === "w" ? /[A-Z]/.test(char) : /[a-z]/.test(char)
    );
    if (pieces.filter((char) => char.toLowerCase() === "k").length !== 1) {
      return problem("kings");
    }
    if (
      pieces.length > 16 ||
      pieces.filter((char) => char.toLowerCase() === "p").length > 8
    ) {
      return problem("tooManyPieces");
    }
  }
  if (/p/i.test(rows[0] + rows[7])) return problem("pawns");

  const fen = [
    // Neighbouring numbers such as "11" mean the same as "2".
    rows.map(mergeEmptySquares).join("/"),
    turn.toLowerCase(),
    possibleCastling(rows, castling),
    enPassant,
    half ?? "0",
    full ?? "1",
  ].join(" ");

  return validateFen(fen).ok ? checkPlayable(fen) : problem("unreadable");
};

const readPgn = (input: string): StartPositionResult => {
  const game = new Chess();
  try {
    game.loadPgn(input);
  } catch {
    return problem("unreadable");
  }

  const hasStart = Boolean(game.getHeaders().FEN);
  if (!game.history().length && !hasStart) return problem("unreadable");

  return checkPlayable(game.fen());
};

const checkPlayable = (fen: string): StartPositionResult => {
  const game = new Chess(fen);
  const turn = game.turn();
  const other = turn === "w" ? "b" : "w";

  const [otherKing] = game.findPiece({ type: "k", color: other });
  if (game.isAttacked(otherKing, turn)) return problem("wrongSideInCheck");
  if (game.isGameOver()) return problem("gameOver");

  return {
    ok: true,
    fen: game.fen(),
    sideToMove: turn === "w" ? "white" : "black",
  };
};

const rowWidth = (row: string) =>
  [...row].reduce((sum, char) => sum + (Number(char) || 1), 0);

const mergeEmptySquares = (row: string) =>
  row.replace(/\d{2,}/g, (digits) => `${rowWidth(digits)}`);

/** Drops castling rights when the king or the rook isn't on its square. */
const possibleCastling = (rows: string[], castling: string) => {
  if (castling !== "-" && !/^[KQkq]+$/.test(castling)) return castling;

  const expand = (row: string) =>
    row.replace(/\d/g, (digit) => ".".repeat(Number(digit)));
  const top = expand(rows[0]);
  const bottom = expand(rows[7]);

  const rights = [
    ["K", bottom[4] === "K" && bottom[7] === "R"],
    ["Q", bottom[4] === "K" && bottom[0] === "R"],
    ["k", top[4] === "k" && top[7] === "r"],
    ["q", top[4] === "k" && top[0] === "r"],
  ] as const;

  return (
    rights
      .filter(([right, possible]) => possible && castling.includes(right))
      .map(([right]) => right)
      .join("") || "-"
  );
};
