import type { PieceSymbol, Square } from "chess.js";
import type { GameEnding, GameId, GameOutcome, Side } from "@/core";
import type { TimeControlId } from "./timeControls";

export type LevelId =
  "beginner" | "casual" | "evenMatch" | "tough" | "expert" | "unbeatable";

export type SideChoice = Side | "random";

export type PromotionPiece = "q" | "r" | "b" | "n";

export interface PlaySettings {
  level: LevelId;
  side: SideChoice;
  /** The full FEN the game starts from. */
  startFen: string;
  /** For the player only. Without it there is no time limit. */
  timeControl?: TimeControlId;
}

/** The player's clock, as it was when it last stopped. */
export interface PlayerClock {
  leftMs: number;
  /**
   * How long the game was when time was last added. A move played again after
   * "Undo" adds none, so taking moves back never gains time.
   */
  paidUpTo: number;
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
  /** Only in games with a time control. */
  clock?: PlayerClock;
  timedOut?: boolean;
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
    | "time"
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
