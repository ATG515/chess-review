/**
 * The shared shape of a game. Every part of the app passes games around as a
 * GameRecord, wherever the game came from.
 */

export type Side = "white" | "black";

export type GameSource = "chesscom" | "lichess" | "computer" | "pgn";

export type TimeClass =
  "bullet" | "blitz" | "rapid" | "classical" | "daily" | "untimed";

/** `<source>:<the site's own id>`, for example "chesscom:188513616022". */
export type GameId = `${GameSource}:${string}`;

/** A chess site account, saved by its public username. */
export interface ChessAccount {
  site: "chesscom" | "lichess";
  /** Written exactly as the site writes it. Compare in lower case. */
  username: string;
}

export interface GamePlayer {
  name: string;
  /** As the PGN has it: after the game on Chess.com, before it on Lichess. */
  rating?: number;
  /** After the game, on either site. Missing if it isn't known. */
  ratingAfter?: number;
  title?: string;
}

/** How the game finished, for wording such as "won by checkmate". */
export type GameEnding =
  | "checkmate"
  | "resignation"
  | "time"
  | "abandoned"
  | "stalemate"
  | "repetition"
  | "insufficient-material"
  | "fifty-moves"
  | "agreement"
  | "unknown";

export interface Opening {
  /** For example "D02". */
  eco?: string;
  /** For example "Queen's Pawn Opening". */
  name: string;
  /** The name before any colon or variation, used to group games. */
  family: string;
}

export interface GameRecord {
  id: GameId;
  source: GameSource;
  /** Whose list this game is in. Empty for a pasted game. */
  account?: ChessAccount;
  /** The side the app's user played. Null for a game between other people. */
  userSide: Side | null;
  white: GamePlayer;
  black: GamePlayer;
  winner: Side | "draw" | null;
  ending: GameEnding;
  /** ISO 8601, in UTC. Show it in the user's own time zone. */
  endedAt: string;
  timeClass: TimeClass;
  /** As the PGN writes it: "600", "180+2", "1/86400" or "-". */
  timeControl: string;
  rated: boolean;
  /** Empty for games that don't start from the usual position. */
  opening?: Opening;
  /** Set only when the game starts from another position. */
  startFen?: string;
  /** The moves in standard notation, White's first. */
  moves: string[];
  /** Seconds left after each move, in the same order as `moves`. */
  clocks?: number[];
  finalFen: string;
  pgn: string;
  /** Where to open the game on its own site. */
  url?: string;
  /** Only for games against the computer. */
  computer?: { levelId: string; approximateRating: number };
}

export type GameOutcome = "win" | "loss" | "draw";

/** The result from the user's side, or null if they didn't play in it. */
export function outcomeForUser(
  game: Pick<GameRecord, "userSide" | "winner">
): GameOutcome | null {
  if (!game.userSide || !game.winner) return null;
  if (game.winner === "draw") return "draw";
  return game.winner === game.userSide ? "win" : "loss";
}

/** Games against the computer and pasted games stay out of Home's numbers. */
export function countsInStatistics(game: Pick<GameRecord, "source">): boolean {
  return game.source === "chesscom" || game.source === "lichess";
}
