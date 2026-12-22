import type { GameEnding, GameRecord, PlayerProfile, TimeClass } from "@/core";
import { readChessComOpening } from "./openingName";
import { readHeader, readPgn } from "./pgn";
import { NOT_FOUND, SiteClient } from "./siteClient";
import { mapInPieces } from "./smooth";
import { GamesCursor, GameSiteApi } from "./types";

const API = "https://api.chess.com/pub/player";

/**
 * Chess.com's public data: https://www.chess.com/news/view/published-data-api
 * Games come a whole month at a time, so a page is a month. The cursor lists the
 * months still to load, newest first.
 */
export const createChessComApi = (client: SiteClient): GameSiteApi => {
  const getJson = <T>(path: string, signal?: AbortSignal) =>
    client.get<T>(`${API}/${path}`, { read: (res) => res.json(), signal });

  return {
    findPlayer: async (username, signal) => {
      const name = username.toLowerCase();

      const profile = await getJson<ApiProfile>(name, signal);
      if (profile === NOT_FOUND) return { status: "not-found" };

      const stats = await getJson<ApiStats>(`${name}/stats`, signal);
      const archives = await getJson<{ archives?: string[] }>(
        `${name}/games/archives`,
        signal
      );

      const player: PlayerProfile = {
        site: "chesscom",
        username: getSpelling(profile),
        avatarUrl: profile.avatar,
        ratings: stats === NOT_FOUND ? {} : getRatings(stats),
      };

      const months = (archives === NOT_FOUND ? [] : (archives.archives ?? []))
        .flatMap((url) => url.match(/\d{4}\/\d{2}$/)?.[0] ?? [])
        .sort()
        .reverse();

      return months.length
        ? { status: "found", player, start: months.join() as GamesCursor }
        : { status: "no-games", player };
    },

    loadPage: async (player, cursor, { onProgress, signal }) => {
      const [month, ...olderMonths] = cursor.split(",");
      const page = await getJson<{ games?: ApiGame[] }>(
        `${player.username.toLowerCase()}/games/${month}`,
        signal
      );

      const received = page === NOT_FOUND ? [] : (page.games ?? []);
      const games = await mapInPieces(
        received.sort((a, b) => b.end_time - a.end_time),
        (game) => toGameRecord(game, player.username)
      );
      onProgress?.(games.length);

      return {
        games,
        next: olderMonths.length ? (olderMonths.join() as GamesCursor) : null,
      };
    },
  };
};

/** The address keeps the player's own capitals; `username` is lower case. */
const getSpelling = ({ username, url }: ApiProfile): string => {
  const spelled = url?.split("/").pop();
  return spelled?.toLowerCase() === username.toLowerCase() ? spelled : username;
};

const getRatings = (stats: ApiStats): PlayerProfile["ratings"] => {
  const toRating = (mode?: ApiMode) =>
    mode?.last && {
      rating: mode.last.rating,
      lastPlayedAt: toIsoDate(mode.last.date),
    };

  return {
    bullet: toRating(stats.chess_bullet),
    blitz: toRating(stats.chess_blitz),
    rapid: toRating(stats.chess_rapid),
    daily: toRating(stats.chess_daily),
  };
};

const toIsoDate = (seconds: number) => new Date(seconds * 1000).toISOString();

const toGameRecord = (
  game: ApiGame,
  username: string
): GameRecord | undefined => {
  // Chess variants can't be reviewed.
  if (game.rules !== "chess" || !game.pgn || !game.end_time) return undefined;

  const isUser = (player: ApiPlayer) =>
    player.username.toLowerCase() === username.toLowerCase();
  if (!isUser(game.white) && !isUser(game.black)) return undefined;

  const { moves, clocks } = readPgn(game.pgn);
  if (!moves.length) return undefined;

  const winner =
    game.white.result === "win"
      ? "white"
      : game.black.result === "win"
        ? "black"
        : "draw";
  // The winner's own result only says "win".
  const reason = winner === "white" ? game.black.result : game.white.result;

  // The number is in the address: ".../game/live/188513616022". Daily games
  // have their own numbers, so they are marked to keep every id unique.
  const [kind, number] = game.url.split("/").slice(-2);

  return {
    id: `chesscom:${kind === "live" ? "" : `${kind}-`}${number}`,
    source: "chesscom",
    account: { site: "chesscom", username },
    userSide: isUser(game.white) ? "white" : "black",
    white: toGamePlayer(game.white),
    black: toGamePlayer(game.black),
    winner,
    ending: ENDINGS[reason] ?? "unknown",
    endedAt: toIsoDate(game.end_time),
    timeClass: game.time_class,
    timeControl: game.time_control ?? "-",
    rated: game.rated,
    opening: readChessComOpening(game.eco, readHeader(game.pgn, "ECO")),
    startFen: readHeader(game.pgn, "FEN"),
    moves,
    clocks,
    finalFen: game.fen,
    pgn: game.pgn,
    url: game.url,
  };
};

const toGamePlayer = ({ username, rating }: ApiPlayer) => ({
  name: username,
  rating,
  ratingAfter: rating,
});

const ENDINGS: Record<string, GameEnding | undefined> = {
  checkmated: "checkmate",
  resigned: "resignation",
  timeout: "time",
  abandoned: "abandoned",
  agreed: "agreement",
  repetition: "repetition",
  stalemate: "stalemate",
  insufficient: "insufficient-material",
  "50move": "fifty-moves",
  timevsinsufficient: "insufficient-material",
};

interface ApiProfile {
  username: string;
  url?: string;
  avatar?: string;
}

interface ApiMode {
  last?: { rating: number; date: number };
}

interface ApiStats {
  chess_bullet?: ApiMode;
  chess_blitz?: ApiMode;
  chess_rapid?: ApiMode;
  chess_daily?: ApiMode;
}

interface ApiPlayer {
  username: string;
  rating: number;
  result: string;
}

interface ApiGame {
  url: string;
  pgn?: string;
  /** The position at the end. */
  fen: string;
  end_time: number;
  time_control?: string;
  rated: boolean;
  time_class: Extract<TimeClass, "bullet" | "blitz" | "rapid" | "daily">;
  rules: string;
  white: ApiPlayer;
  black: ApiPlayer;
  /** The address of the opening's page. */
  eco?: string;
}
