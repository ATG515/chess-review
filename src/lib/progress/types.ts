import type {
  ChessAccount,
  GameAnalysis,
  GameId,
  GameRecord,
  PlayerProfile,
} from "@/core";

export type Json =
  string | number | boolean | null | Json[] | { [key: string]: Json };

/** A chess account the player linked. */
export interface LinkedAccount extends ChessAccount {
  /** What the site last said about the player, such as their ratings. */
  profile?: PlayerProfile;
}

/** How a player is doing on one move from the "3 moves" practice. */
export interface PracticeResult {
  gameId: GameId;
  /** As in GameAnalysis: 1 is the first move of the game. */
  ply: number;
  wrongTries: number;
  /** ISO 8601, in UTC. */
  lastTriedAt: string;
  /** When they first found the best move. Missing until they do. */
  solvedAt?: string;
  /** When they were first shown the best move. Missing until they are. */
  shownAt?: string;
}

export type ItemKind = "account" | "practice" | "setting";

interface Synced {
  /** A new value on every change, removed once the account has the change. */
  dirty?: string;
  /** The account's version that this one matches. */
  syncedAt?: string;
}

/** A game as the browser keeps it. */
export interface StoredGame extends Synced {
  id: GameId;
  /** Missing once deleted. */
  game?: GameRecord;
  deleted: boolean;
  /** When the player added or deleted it, in milliseconds since 1970. */
  changedAt: number;
}

export interface StoredAnalysis extends Synced {
  gameId: GameId;
  preset: GameAnalysis["preset"];
  analysis: GameAnalysis;
}

/** A linked chess account, a practice result or a setting. */
export interface StoredItem extends Synced {
  kind: ItemKind;
  id: string;
  /** Missing once deleted. */
  data?: Json;
  deleted: boolean;
  changedAt: number;
}

export interface Account {
  id: string;
  email?: string;
}

export type SaveStatus =
  /** Not signed in. Progress is kept in this browser only. */
  | "browser-only"
  /** Sending or fetching changes. */
  | "syncing"
  /** The account has everything in this browser. */
  | "saved"
  /** The account couldn't be reached. It tries again by itself. */
  | "waiting"
  /** The sign-in ran out. Progress is still in this browser, and signing in
   * to the same account again carries on. */
  | "signed-out";

export interface ProgressState {
  /** False until the saved sign-in, if any, has been checked. */
  ready: boolean;
  /**
   * Whether to offer signing in. It starts false, and stays false if the app was
   * built without a Supabase project or Google is switched off there.
   */
  accountsAvailable: boolean;
  account?: Account;
  status: SaveStatus;
  /** True after Google sends the player back without signing them in. */
  signInFailed: boolean;
}
