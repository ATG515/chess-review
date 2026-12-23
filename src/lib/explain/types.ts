import { Color, PieceSymbol, Square } from "chess.js";
import type {
  AnalysedPosition,
  GameAnalysis,
  GameId,
  MoveQuality,
  Side,
} from "@/core";

export interface PieceOn {
  type: PieceSymbol;
  color: Color;
  square: Square;
}

/**
 * What we can prove about a move from the position and the engine's lines.
 * A reason holds facts only. sentences.ts turns it into words.
 */
export type Reason =
  // What went wrong
  | { kind: "stalemate" }
  | { kind: "allowsMate"; inMoves: number; guard?: PieceOn; square?: Square }
  | { kind: "missedMate"; inMoves: number }
  | { kind: "movedIntoAttack"; piece: PieceOn }
  | { kind: "badCapture"; piece: PieceOn; taken: PieceOn }
  | { kind: "leftUnguarded"; piece: PieceOn; guard: PieceOn; alone: boolean }
  | { kind: "openedLine"; piece: PieceOn; moved: PieceOn }
  | { kind: "leftAttacked"; piece: PieceOn }
  | { kind: "canBeTaken"; piece: PieceOn }
  | { kind: "allowsFork"; targets: [PieceOn, PieceOn] }
  | { kind: "allowsPromotion"; byTaking: boolean }
  | { kind: "allowsTrap"; piece: PieceOn }
  | { kind: "losesSoon"; piece?: PieceOn }
  | { kind: "missedTakingBack"; square: Square }
  | { kind: "missedCapture"; piece: PieceOn; free: boolean }
  | { kind: "missedFork"; targets: [PieceOn, PieceOn] }
  | { kind: "missedTrap"; piece: PieceOn }
  | { kind: "missedPromotion" }
  | { kind: "missedWin"; piece?: PieceOn }
  | { kind: "opensKing"; square: Square }
  | { kind: "lostCastling" }
  | { kind: "movedKingCover" }
  | { kind: "missedCastling"; otherSide: boolean }
  | { kind: "betterMove"; san: string; attacks?: PieceOn; slightly?: boolean }
  // What a move does
  | { kind: "checkmate" }
  | { kind: "onlyMove" }
  | { kind: "promotes"; to: PieceSymbol }
  | { kind: "sacrifice"; piece: PieceOn }
  | { kind: "forcesMate"; inMoves: number }
  | { kind: "takesBack"; square: Square }
  | { kind: "wins"; piece: PieceOn }
  | { kind: "trades"; gives: PieceSymbol; takes: PieceSymbol }
  | { kind: "takes"; piece: PieceOn }
  | { kind: "castles" }
  | { kind: "traps"; piece: PieceOn }
  | { kind: "forks"; targets: [PieceOn, PieceOn] }
  | { kind: "leavesCheck"; how: "king" | "block"; piece: PieceOn }
  | { kind: "escapes"; piece: PieceOn }
  | { kind: "protects"; piece: PieceOn }
  | { kind: "attacks"; piece: PieceOn }
  | { kind: "pins"; piece: PieceOn; to: PieceOn }
  | { kind: "checks" }
  | { kind: "eyesWeakSquare"; piece: PieceOn; square: Square }
  | { kind: "develops"; piece: PieceOn }
  | { kind: "takesCentre" }
  | { kind: "takesOpenFile" }
  | { kind: "pushesPassedPawn" }
  | { kind: "keepsGuard"; guard: PieceOn; piece?: PieceOn; square: Square }
  | { kind: "winsSoon"; piece?: PieceOn }
  | { kind: "onlyGoodMove" }
  | { kind: "strongest" }
  | { kind: "solid" }
  | { kind: "bookMove" }
  // The small things a quiet move does
  | { kind: "attacksPawn"; piece: PieceOn }
  | { kind: "backsUp"; guard: PieceOn; piece: PieceOn }
  | { kind: "opensPath"; piece: PieceOn }
  | { kind: "givesKingRoom" }
  | { kind: "movesKingUp" }
  | { kind: "gainsReach"; piece: PieceOn }
  | { kind: "gainsSpace" }
  | { kind: "goesTo"; piece: PieceOn }
  // Said while the answer is still hidden
  | { kind: "somethingBetter" }
  | { kind: "hintGuard"; square: Square }
  | { kind: "hintMate" }
  | { kind: "hintStopMate" }
  | { kind: "hintCapture" }
  | { kind: "hintFork" }
  | { kind: "hintUnderAttack" }
  | { kind: "hintCheck" }
  | { kind: "hintPiece"; piece: PieceSymbol };

/** Where a line leads for the side that starts it. */
export interface Outcome {
  standing: Standing;
  /** What the line wins or loses on balance: one piece, or a mix. */
  wins?: PieceSymbol | "material";
  loses?: PieceSymbol | "material";
  /** Moves until this side gives checkmate. Negative if they get mated. */
  mate?: number;
  /** Said at the end of the line, where "this line" would be odd. */
  isOver?: boolean;
}

/** How the game stands for one side, from winning to losing. */
export type Standing = "winning" | "ahead" | "level" | "behind" | "losing";

/** The groups that Home's "What went wrong" counts. */
export type MistakeTheme =
  "leftSomething" | "weakened" | "tactic" | "missedMaterial";

export interface Explanation {
  /** One short sentence, ready to show. */
  text: string;
  /**
   * The facts behind the sentence. A language model that improves the wording
   * later should be given these, and its text dropped if it adds to them.
   */
  reason: Reason;
  /** Squares worth marking on the board. */
  squares: Square[];
  /** Set when the move was a mistake that fits one of Home's groups. */
  theme?: MistakeTheme;
}

/** A game with its analysis. `replay()` in src/lib/engine gives the boards. */
export interface GameToExplain {
  /** The board before each move, and one after the last. */
  fens: string[];
  uciMoves: string[];
  analysis: GameAnalysis;
  /** This side is called "you". Null when the user didn't play. */
  userSide: Side | null;
}

export interface Voice {
  /** This side is called "you". Left out, both sides go by their colour. */
  player?: Color;
  /** Call the opponent "they" instead of their colour. */
  opponentAsThey?: boolean;
}

/** One move, cut out of its game. */
export interface MoveToExplain {
  /** The position before the move. */
  fen: string;
  /** The move in engine notation: "e2e4", "e7e8q". */
  move: string;
  before: AnalysedPosition;
  after: AnalysedPosition;
  quality?: MoveQuality;
  /** The opponent's move just before, so that taking back is recognised. */
  previous?: { fen: string; move: string };
}

export interface TryExplanation extends Explanation {
  /** True when the move is as good as the engine's best. */
  found: boolean;
}

export interface PracticeMove {
  gameId: GameId;
  ply: number;
  /** The position to solve. */
  fen: string;
  side: Side;
  playedMove: string;
  playedSan: string;
  bestMove: string;
  bestSan: string;
  /** Percentage points of win chance that the move gave away. */
  winChanceLost: number;
  hint: Explanation;
  whyBad: Explanation;
  whyBest: Explanation;
}
