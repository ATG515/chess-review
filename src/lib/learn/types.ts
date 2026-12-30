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
  | "slav"
  | "bishops-opening"
  | "four-knights"
  | "alapin"
  | "jobava-london"
  | "reti"
  | "philidor"
  | "petroff"
  | "alekhine"
  | "dutch"
  | "nimzo-indian";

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

/** Named as on the board. */
type Square =
  `${"a" | "b" | "c" | "d" | "e" | "f" | "g" | "h"}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export interface BoardMarks {
  arrows?: {
    from: Square;
    to: Square;
    kind: "best" | "alternative" | "threat";
  }[];
  rings?: { square: Square; kind: "hint" | "danger" }[];
}

/** A plain line, a line that carries the feeling, and one or two sentences. */
export interface Words {
  first: string; // "Aim at f7,"          at most about 28 characters
  second: string; // "then take the centre."
  text: string; // at most about 190 characters
}

/** A row that can be pressed to see it on the board. */
export interface ShownIdea {
  /** "f7", "e4, e5", or a piece. Left out in the plans, which are numbered. */
  mark?:
    | string
    | {
        piece: "king" | "queen" | "rook" | "bishop" | "knight" | "pawn";
        side: Side;
      };
  title: string; // at most about 34 characters
  text: string; // at most about 90 characters
  /** Moves from the starting board. Left out: the end of the listed main line. */
  moves?: string;
  marks?: BoardMarks;
}

export interface CourseMove {
  san: string;
  /** Row in the list of moves, no full stop: "Develops and attacks e4". At most about 45 characters. */
  why: string;
  /** On the map: "Attacks e4". At most 20 characters. Needed in the first four plies after `start`. */
  short?: string;
  /** The black card once the move is on the board. */
  say: Words;
  marks?: BoardMarks;
  /**
   * Only on the last move of a branch: the player's ideas from that position.
   * Two to six sentences, with arrows for some of the moves they name.
   */
  ahead?: { text: string; arrows: NonNullable<BoardMarks["arrows"]> };
  /** What can follow. The first one is the main line. Several only where the choice matters. */
  next?: CourseMove[];
}

/** One reply of the opponent to `start`, and everything after it. */
export interface CourseLine extends CourseMove {
  /** Card "When Black plays 3…Bc5," + second + text, before it is seen. */
  invite: { second: string; text: string };
}

/** Everything the Learn Openings screens say about an opening. Our own words. */
export interface OpeningCourse {
  id: OpeningId;
  /** Moves that define the opening. Always ends with the player's own move. */
  start: string; // "e4 e5 Nf3 Nc6 Bc4", or "e4 c6" for Black
  /** Reading step 1. */
  about: Words & {
    why: {
      icon: "shield" | "repeat" | "trending-up" | "target" | "swords" | "clock";
      title: string;
      text: string;
    }[];
    marks?: BoardMarks;
  };
  /** Reading step 2. The moves and reasons come from the lesson's own mainLine. `upTo` = how many plies are listed (12 at most). */
  mainLine: Words & { upTo: number };
  /** Reading step 3. `moves` gives the structure; the screen takes the pieces off, all but the kings. */
  pawns: Words & { moves: string; items: ShownIdea[]; sources?: Citation[] }; // 3 items, all with a mark
  /** Reading step 4: squares and pieces, 3 or 4 items, all with a mark. */
  keys: Words & { items: ShownIdea[] };
  /** Reading step 5. 2 or 3 items each. */
  plans: {
    mine: Words & { items: ShownIdea[] };
    theirs: Words & { items: ShownIdea[] };
  };
  /** 5 to 7 replies of the opponent, most played first. Every branch ends with the player's move. */
  lines: CourseLine[];
}
