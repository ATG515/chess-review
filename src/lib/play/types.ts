import type { PieceSymbol, Square } from "chess.js";
import type { GameEnding, GameId, GameOutcome, Side } from "@/core";

export type LevelId =
  "beginner" | "casual" | "evenMatch" | "tough" | "expert" | "unbeatable";

export type SideChoice = Side | "random";

export type PromotionPiece = "q" | "r" | "b" | "n";

export interface PlaySettings {
  level: LevelId;
  side: SideChoice;
  /** The full FEN the game starts from. */
  startFen: string;
}

/**
 * Everything needed to rebuild a game against the computer.
 * It is plain JSON, so it can be stored as it is.
 */
export interface ComputerGame {
  /** "computer:" and a random id, the same wherever the game is stored. */
  id: GameId;
  settings: PlaySettings;
  /** The side the player got. It differs from settings.side only for "random". */
  userSide: Side;
  /** Every move so far in UCI form, such as "e2e4" or "c7c8q". */
  moves: string[];
  resigned: boolean;
  startedAt: string;
  finishedAt?: string;
}

export interface Outcome {
  /** From the player's side. */
  result: GameOutcome;
  ending: Extract<
    GameEnding,
    | "checkmate"
    | "resignation"
    | "stalemate"
    | "repetition"
    | "insufficient-material"
    | "fifty-moves"
  >;
}

export interface PlayedMove {
  by: "player" | "computer";
  side: Side;
  moveNumber: number;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
}
