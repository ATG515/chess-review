import type { ChessAccount, PlayerProfile } from "@/core";
import { createChessComApi } from "./chessCom";
import { createLichessApi } from "./lichess";
import { createSiteClient, SiteNotAnsweringError } from "./siteClient";
import {
  FindPlayerResult,
  GamesCursor,
  GameSiteApi,
  LoadedGames,
  LoadGamesOptions,
  LoadGamesResult,
  NotAnswering,
} from "./types";

export {
  type PastedGame,
  type PastedGameResult,
  readPastedGame,
  readPastedNames,
} from "./pastedGame";
export type * from "./types";

type GameSite = ChessAccount["site"];
export type GameSites = Record<GameSite, GameSiteApi>;

/** Enough for "Your last 20 rapid games" for most players. */
const DEFAULT_MIN_GAMES = 30;

export const createGameLoader = (sites: GameSites) => ({
  /** Looks a player up by name. Nothing is sent for an impossible name. */
  findPlayer: async (
    site: GameSite,
    username: string,
    signal?: AbortSignal
  ): Promise<FindPlayerResult> => {
    const name = username.trim().replace(/^@/, "");
    if (!/^[\w-]{2,30}$/.test(name)) return { status: "not-found" };

    try {
      return await sites[site].findPlayer(name, signal);
    } catch (error) {
      return toNotAnswering(error);
    }
  },

  /**
   * Loads games, newest first, from `start` (see `findPlayer`) or from where an
   * earlier call stopped. Whatever happens, the games received are returned.
   */
  loadGames: async (
    player: PlayerProfile,
    start: GamesCursor,
    {
      minGames = DEFAULT_MIN_GAMES,
      since = "",
      lookFurther,
      onProgress,
      signal,
    }: LoadGamesOptions = {}
  ): Promise<LoadGamesResult> => {
    const loaded: LoadedGames = { games: [], next: start };

    try {
      while (loaded.next && (since || loaded.games.length < minGames)) {
        const page = await sites[player.site].loadPage(player, loaded.next, {
          onProgress: (count) => onProgress?.(loaded.games.length + count),
          since,
          // Older months don't change.
          lookFurther: loaded.next === start ? lookFurther : undefined,
          signal,
        });
        const newGames = page.games.filter((game) => game.endedAt > since);

        loaded.games.push(...newGames);
        loaded.listedAt ??= page.listedAt;
        loaded.next = page.next;
        if (newGames.length < page.games.length) break;
      }
      return { status: "loaded", ...loaded };
    } catch (error) {
      return { ...toNotAnswering(error), ...loaded };
    }
  },
});

const toNotAnswering = (error: unknown): NotAnswering => {
  if (!(error instanceof SiteNotAnsweringError)) throw error;
  return { status: "not-answering", retryAt: error.retryAt };
};

/** One client per site for the whole app, so requests never overlap. */
export const { findPlayer, loadGames } = createGameLoader({
  chesscom: createChessComApi(createSiteClient()),
  lichess: createLichessApi(createSiteClient()),
});
