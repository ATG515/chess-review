import type { GameEnding, GameRecord, PlayerProfile, TimeClass } from "@/core";
import { readChessComOpening } from "./openingName";
import { readHeader, readPgn } from "./pgn";
import { NOT_FOUND, SiteClient, SiteNotAnsweringError } from "./siteClient";
import { mapInPieces } from "./smooth";
import { GamesCursor, GameSiteApi, LookFurther } from "./types";

const API = "https://api.chess.com/pub/player";

/**
 * Chess.com makes each list anew only once or twice a day, whatever its headers
 * say. One older than this may miss the latest games.
 */
const OLD_LIST_MS = 60 * 1000;
/** "600" or "300+3", in seconds. Daily games have another form. */
const LIVE_TIME_CONTROL = /^(\d+)(?:\+(\d+))?$/;
/** The time controls to ask for, one request each. */
const MOST_TIME_CONTROLS = 3;
/** One request for each, so this stays low. */
const MOST_OPPONENTS = 5;

/**
 * Chess.com's public data: https://www.chess.com/news/view/published-data-api
 * Games come a whole month at a time, so a page is a month. The cursor lists the
 * months still to load, newest first.
 */
export const createChessComApi = (
  client: SiteClient,
  now: () => number = Date.now
): GameSiteApi => {
  const getJson = <T>(path: string, signal?: AbortSignal) =>
    client.get<T>(`${API}/${path}`, { read: (res) => res.json(), signal });

  /**
   * The same month as text, which is a list of its own. It has no game numbers,
   * so each missing game itself comes from the opponent's list.
   */
  const readMonthAsText = async (
    player: PlayerProfile,
    month: string,
    isWanted: (endedAt: string) => boolean,
    signal?: AbortSignal
  ): Promise<{ games: GameRecord[]; listedAt?: string }> => {
    const name = player.username.toLowerCase();
    const list = await client.get(`${API}/${name}/games/${month}/pgn`, {
      accept: "application/x-chess-pgn",
      read: async (res) => ({
        text: await res.text(),
        listedAt: readListedAt(res),
      }),
      signal,
    });
    if (list === NOT_FOUND) return { games: [] };

    const missing = readEndings(list.text, name).filter(({ endedAt }) =>
      isWanted(endedAt)
    );
    const months = new Map<string, ApiGame[]>();
    const games: GameRecord[] = [];
    for (const { opponent, endedAt } of missing) {
      if (!months.has(opponent)) {
        if (months.size === MOST_OPPONENTS) break;
        const page = await getJson<{ games?: ApiGame[] }>(
          `${opponent}/games/${month}`,
          signal
        );
        months.set(opponent, page === NOT_FOUND ? [] : (page.games ?? []));
      }
      const found = months
        .get(opponent)
        ?.find(
          ({ white, black, end_time }) =>
            [white, black].some((p) => p.username.toLowerCase() === name) &&
            toIsoDate(end_time) === endedAt
        );
      const game = found && toGameRecord(found, player.username);
      if (game) games.push(game);
    }
    const isComplete = games.length === missing.length;
    return { games, listedAt: isComplete ? list.listedAt : undefined };
  };

  /** Every game with one time control, such as "300+3", in a list of its own. */
  const readTimeControl = async (
    player: PlayerProfile,
    timeControl: string,
    isWanted: (endedAt: string) => boolean,
    signal?: AbortSignal
  ): Promise<GameRecord[]> => {
    const [, base, extra = "0"] = LIVE_TIME_CONTROL.exec(timeControl) ?? [];
    if (!base) return [];
    const name = player.username.toLowerCase();
    const list = await getJson<{ games?: ApiGame[] }>(
      `${name}/games/live/${base}/${extra}`,
      signal
    );
    return (list === NOT_FOUND ? [] : (list.games ?? []))
      .filter(({ end_time }) => end_time && isWanted(toIsoDate(end_time)))
      .flatMap((game) => toGameRecord(game, player.username) ?? []);
  };

  /** Looks for games that the month's own list doesn't have yet. */
  const findMissing = async (
    player: PlayerProfile,
    month: string,
    { timeControls }: LookFurther,
    isWanted: (endedAt: string) => boolean,
    signal?: AbortSignal
  ): Promise<{ games: GameRecord[]; listedAt?: string }> => {
    const games: GameRecord[] = [];
    try {
      const text = await readMonthAsText(player, month, isWanted, signal);
      games.push(...text.games);
      if (text.listedAt && !isOld(text.listedAt)) return text;

      // One that has just given a game spares the others for next time.
      for (const timeControl of timeControls
        .filter((name) => LIVE_TIME_CONTROL.test(name))
        .slice(0, MOST_TIME_CONTROLS)) {
        if (games.length) break;
        games.push(
          ...(await readTimeControl(player, timeControl, isWanted, signal))
        );
      }
      return { games, listedAt: text.listedAt };
    } catch (error) {
      // The month's own list did arrive, so that is still an answer.
      if (!(error instanceof SiteNotAnsweringError)) throw error;
      return { games };
    }
  };

  const isOld = (listedAt: string) =>
    now() - Date.parse(listedAt) > OLD_LIST_MS;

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

    loadPage: async (
      player,
      cursor,
      { onProgress, since, lookFurther, signal }
    ) => {
      const [month, ...olderMonths] = cursor.split(",");
      const page = await client.get(
        `${API}/${player.username.toLowerCase()}/games/${month}`,
        {
          read: async (res) => ({
            ...((await res.json()) as { games?: ApiGame[] }),
            listedAt: readListedAt(res),
          }),
          signal,
        }
      );

      const received = page === NOT_FOUND ? [] : (page.games ?? []);
      let listedAt = page === NOT_FOUND ? undefined : page.listedAt;
      const games = await mapInPieces(
        received.sort((a, b) => b.end_time - a.end_time),
        (game) => toGameRecord(game, player.username)
      );
      if (since && lookFurther && listedAt && isOld(listedAt)) {
        const listed = new Set(games.map(({ endedAt }) => endedAt));
        const missing = await findMissing(
          player,
          month,
          lookFurther,
          (endedAt) =>
            endedAt > since &&
            !listed.has(endedAt) &&
            !lookFurther.known.has(endedAt),
          signal
        );
        games.unshift(...missing.games);
        games.sort((a, b) => b.endedAt.localeCompare(a.endedAt));
        if (missing.listedAt && missing.listedAt > listedAt) {
          listedAt = missing.listedAt;
        }
      }
      onProgress?.(games.length);

      return {
        games,
        next: olderMonths.length ? (olderMonths.join() as GamesCursor) : null,
        listedAt,
      };
    },
  };
};

/** Chess.com writes "Wednesday, 23-Dec-2026 10:19:34 GMT+0000". */
const readListedAt = ({ headers }: Response): string | undefined => {
  const [, day, month, year, time] =
    headers
      .get("last-modified")
      ?.match(/(\d{1,2})[- ](\w{3})[- ](\d{4}) (\d\d:\d\d:\d\d)/) ?? [];
  const date = Date.parse(`${day} ${month} ${year} ${time} GMT`);
  return Number.isNaN(date) ? undefined : new Date(date).toISOString();
};

/** Who each game in a month's text was against, and when it ended. */
const readEndings = (text: string, name: string) =>
  text.split(/^(?=\[Event )/m).flatMap((pgn) => {
    const [white, black] = ["White", "Black"].map((side) =>
      readHeader(pgn, side)?.toLowerCase()
    );
    const opponent = white === name ? black : white;
    const day = readHeader(pgn, "EndDate")?.replaceAll(".", "-");
    const ended = Date.parse(`${day}T${readHeader(pgn, "EndTime")}Z`);
    return opponent && !Number.isNaN(ended)
      ? [{ opponent, endedAt: new Date(ended).toISOString() }]
      : [];
  });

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
