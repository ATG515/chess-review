import type { GameRecord, PlayerProfile } from "@/core";

/** Where to carry on loading. Opaque: only pass it back to `loadGames`. */
export type GamesCursor = string & { readonly __cursor: unique symbol };

export interface NotAnswering {
  status: "not-answering";
  /** Asking before this time (milliseconds since 1970) fails straight away. */
  retryAt: number;
}

export type FindPlayerResult =
  | { status: "found"; player: PlayerProfile; start: GamesCursor }
  | { status: "no-games"; player: PlayerProfile }
  | { status: "not-found" }
  | NotAnswering;

export interface LoadedGames {
  /** Newest first. */
  games: GameRecord[];
  /** Where the older games start, or null when there are none left. */
  next: GamesCursor | null;
  /** When the site made the list of the newest games, if it says (ISO 8601). */
  listedAt?: string;
}

/** Even when the site stops answering, the games it already gave are kept. */
export type LoadGamesResult =
  ({ status: "loaded" } & LoadedGames) | (NotAnswering & LoadedGames);

export interface LookFurther {
  /** When the games that are already here ended (ISO 8601). */
  known: ReadonlySet<string>;
  /**
   * Such as "300+3", the likeliest first. Each has its own list, which stays
   * the same for up to a day once asked for. So name them only when the player
   * asks for new games, and not in a quiet update.
   */
  timeControls: string[];
}

export interface LoadGamesOptions {
  /** Stop once there are this many games. A page is never cut short. */
  minGames?: number;
  /** Stop at games that ended at or before this ISO date. For "Get new games". */
  since?: string;
  /** With `since`: where else to look when the site's own list is old. */
  lookFurther?: LookFurther;
  /** At most 10 times a second, and once at the end of each page. */
  onProgress?: (gamesSoFar: number) => void;
  signal?: AbortSignal;
}

export interface GameSiteApi {
  findPlayer(
    username: string,
    signal?: AbortSignal
  ): Promise<Exclude<FindPlayerResult, NotAnswering>>;
  /** One page of games. Throws SiteNotAnsweringError. */
  loadPage(
    player: PlayerProfile,
    cursor: GamesCursor,
    options: {
      onProgress?: (gamesInPage: number) => void;
      /** Only games that ended after this are wanted. */
      since?: string;
      lookFurther?: LookFurther;
      signal?: AbortSignal;
    }
  ): Promise<LoadedGames>;
}
