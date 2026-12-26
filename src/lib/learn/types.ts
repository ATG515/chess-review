import type { Side } from "@/core";

export type OpeningId =
  | "london"
  | "italian"
  | "queens-gambit"
  | "ruy-lopez"
  | "scotch"
  | "english"
  | "vienna"
  | "kings-gambit"
  | "nimzowitsch-larsen"
  | "kings-indian-attack"
  | "open-game"
  | "sicilian"
  | "scandinavian"
  | "caro-kann"
  | "french"
  | "pirc-modern"
  | "kings-indian"
  | "queens-gambit-accepted"
  | "queens-gambit-declined"
  | "slav";

/** Where an idea comes from. */
export interface Source {
  title: string;
  author: string;
  /** The author's chess title. With two authors, the higher one. */
  authorTitle?: "GM" | "IM" | "FM";
  kind: "book" | "article";
  /** For a book, the free sample from its publisher or seller. */
  url: string;
}

/** A source, and the page of the linked file when it is known. */
export interface Citation {
  source: string;
  page?: number;
}

/** Something a trusted source says, in our own words. */
export interface Idea {
  text: string;
  sources: Citation[];
}

/** What a player should know about an opening. Written by hand. */
export interface OpeningLesson {
  id: OpeningId;
  name: string;
  /** The side the player learns it for. */
  side: Side;
  goal: Idea;
  /** The squares to fight for, most important first. */
  keySquares: (Idea & { square: string })[];
  /** Where the player's pieces belong, such as `Bc4`. Pawns are a bare square. */
  setup: { pieces: string[]; sources: Citation[] };
  mainLine: {
    /** Both sides' moves. `why` is our own explanation, not the source's. */
    moves: { san: string; why: string }[];
    sources: Citation[];
  };
  /** What to do after the main line, in order. */
  plan: Idea[];
  /** What the other side is trying to do. */
  opponentPlan: Idea[];
}

/** A move and how many games it was played in: club players', then masters'. */
export type MoveCount = [san: string, club: number, masters: number];

export interface OpeningPosition {
  /** The usual way to reach it, from the starting board. Empty for the start. */
  moves: string;
  /** Games that reached it by any order of moves: club players', masters'. */
  games: [club: number, masters: number];
  /** From White's side, in hundredths of a pawn. A mate counts as 1000. */
  cp?: number;
  /** The engine's choice. */
  best?: string;
  /** What was played here, most common among club players first. */
  next: MoveCount[];
}

export interface OpeningMistake {
  by: Side;
  /** The moves before the mistake. */
  moves: string;
  played: string;
  better: string;
  /** The reply that shows why it is a mistake, and how the game goes on. */
  punishedBy: string[];
  /** How much it gives away, in hundredths of a pawn. */
  loss: number;
  /** Games in which it was played, and games that had the position. */
  count: number;
  outOf: number;
}

/** A position from a real game with one clearly best move. */
export interface TestPosition {
  fen: string;
  best: string;
  /** How the game should go on, starting with `best`. */
  line: string[];
  /** How far `best` is ahead of the second choice, in hundredths of a pawn. */
  margin: number;
  /** The game it is from. */
  url: string;
}

/** What people play in an opening. Counted from games, not written by hand. */
export interface OpeningLines {
  id: OpeningId;
  /** Games counted, and their results from White's side. */
  games: Record<
    "club" | "masters",
    { total: number; whiteWins: number; draws: number; blackWins: number }
  >;
  /** Every named variation in Lichess's list. */
  named: { eco: string; name: string; moves: string }[];
  positions: OpeningPosition[];
  /** Common mistakes, most common first. */
  mistakes: OpeningMistake[];
  /** Never part of the lesson, so they show whether it was understood. */
  tests: TestPosition[];
}
