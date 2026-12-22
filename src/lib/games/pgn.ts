import type { GameEnding } from "@/core";
import { Chess } from "chess.js";

export interface PgnContent {
  moves: string[];
  /** Missing unless every move has one. */
  clocks?: number[];
}

/**
 * Reads the moves and clocks from a PGN the sites made. It doesn't replay the
 * game, which would be far too slow for a month of games.
 */
export const readPgn = (pgn: string): PgnContent => {
  const text = pgn.replace(/^\[.*\]\s*$/gm, "");
  const moves = text
    .replace(/\{[^}]*\}/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^\d+\.+/, "").replace(/[!?]+$/, ""))
    .filter((token) => /^[a-hKQRBNO]/.test(token));
  const clocks = [...text.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map(
    ([, hours, minutes, seconds]) =>
      Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
  );

  return {
    moves,
    clocks: moves.length === clocks.length ? clocks : undefined,
  };
};

export const readHeader = (pgn: string, name: string): string | undefined =>
  pgn.match(new RegExp(`^\\[${name} "(.*)"\\]`, "m"))?.[1];

/** Why a game was drawn, for a site that only says that it was. */
export const getDrawReason = (pgn: string): GameEnding => {
  try {
    const game = new Chess();
    game.loadPgn(pgn);
    if (game.isStalemate()) return "stalemate";
    if (game.isInsufficientMaterial()) return "insufficient-material";
    if (game.isThreefoldRepetition()) return "repetition";
    if (game.isDrawByFiftyMoves()) return "fifty-moves";
    return "agreement";
  } catch {
    return "unknown";
  }
};
