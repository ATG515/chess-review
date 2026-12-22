import type { ChessAccount, TimeClass } from "./game";

/** What a chess site says publicly about one of its players. */
export interface PlayerProfile extends ChessAccount {
  avatarUrl?: string;
  /** Only for the time classes the player has a rating in. */
  ratings: Partial<Record<TimeClass, PlayerRating>>;
}

export interface PlayerRating {
  rating: number;
  /** ISO 8601, in UTC. Lichess doesn't say. */
  lastPlayedAt?: string;
}
