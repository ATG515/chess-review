import type {
  GameEnding,
  GamePlayer,
  GameRecord,
  PlayerProfile,
  Side,
  TimeClass,
} from "@/core";
import { readLichessOpening } from "./openingName";
import { getDrawReason, readHeader, readPgn } from "./pgn";
import { NOT_FOUND, SiteClient, SiteNotAnsweringError } from "./siteClient";
import { limitRate, mapInPieces } from "./smooth";
import { GamesCursor, GameSiteApi } from "./types";

const API = "https://lichess.org/api";
const PAGE_SIZE = 100;
const RATED_TIME_CLASSES = ["bullet", "blitz", "rapid", "classical"] as const;

/**
 * Lichess's public data: https://lichess.org/api
 * The cursor is the time to load games before, or "newest".
 */
export const createLichessApi = (client: SiteClient): GameSiteApi => ({
  findPlayer: async (username, signal) => {
    const user = await client.get<ApiUser>(`${API}/user/${username}`, {
      read: (res) => res.json(),
      signal,
    });
    // A closed account shows nothing, not even its name.
    if (user === NOT_FOUND || user.disabled) return { status: "not-found" };

    const player: PlayerProfile = {
      site: "lichess",
      username: user.username,
      ratings: getRatings(user),
    };

    return user.count?.all
      ? { status: "found", player, start: "newest" as GamesCursor }
      : { status: "no-games", player };
  },

  loadPage: async (player, cursor, { onProgress, signal }) => {
    const params = new URLSearchParams({
      max: String(PAGE_SIZE),
      sort: "dateDesc",
      pgnInJson: "true",
      clocks: "true",
      opening: "true",
      lastFen: "true",
      perfType: "ultraBullet,bullet,blitz,rapid,classical,correspondence",
    });
    if (cursor !== "newest") params.set("until", cursor);

    const page = await client.get<ApiGame[]>(
      `${API}/games/user/${player.username}?${params}`,
      {
        accept: "application/x-ndjson",
        read: (res) => readLines<ApiGame>(res, limitRate(onProgress)),
        signal,
      }
    );
    // The player exists, so this is Lichess turning us away, not an empty list.
    if (page === NOT_FOUND)
      throw new SiteNotAnsweringError(Date.now() + 60_000);
    const received = page;

    const games = await mapInPieces(
      received.sort((a, b) => b.lastMoveAt - a.lastMoveAt),
      (game) => toGameRecord(game, player.username)
    );
    onProgress?.(games.length);
    const oldest = Math.min(...received.map((game) => game.createdAt));

    return {
      games,
      next:
        received.length === PAGE_SIZE
          ? (String(oldest - 1) as GamesCursor)
          : null,
    };
  },
});

/** Lichess sends one game per line, as it finds them. */
const readLines = async <T>(
  response: Response,
  onLine?: (count: number) => void
): Promise<T[]> => {
  const items: T[] = [];
  const add = (line: string) => {
    if (!line.trim()) return;
    items.push(JSON.parse(line));
    onLine?.(items.length);
  };

  if (!response.body) return items;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let unfinishedLine = "";
  for (;;) {
    const { done, value } = await reader.read();
    unfinishedLine += decoder.decode(value, { stream: !done });
    const lines = unfinishedLine.split("\n");
    unfinishedLine = lines.pop() ?? "";
    lines.forEach(add);
    if (done) break;
  }
  add(unfinishedLine);

  return items;
};

const getRatings = (user: ApiUser): PlayerProfile["ratings"] =>
  Object.fromEntries(
    RATED_TIME_CLASSES.flatMap((timeClass) => {
      const perf = user.perfs?.[timeClass];
      // Everyone starts at 1500: without a game it means nothing.
      return perf?.games ? [[timeClass, { rating: perf.rating }]] : [];
    })
  );

const toGameRecord = (
  game: ApiGame,
  username: string
): GameRecord | undefined => {
  if (game.variant !== "standard" || !game.pgn) return undefined;
  if (UNFINISHED_STATUSES.includes(game.status)) return undefined;

  const isUser = (side: Side) =>
    game.players[side].user?.name.toLowerCase() === username.toLowerCase();
  if (!isUser("white") && !isUser("black")) return undefined;

  const { moves, clocks } = readPgn(game.pgn);
  if (!moves.length) return undefined;

  const { clock, daysPerTurn } = game;
  const winner = game.winner ?? "draw";

  return {
    id: `lichess:${game.id}`,
    source: "lichess",
    account: { site: "lichess", username },
    userSide: isUser("white") ? "white" : "black",
    white: toGamePlayer(game.players.white),
    black: toGamePlayer(game.players.black),
    winner,
    ending: getEnding(game, winner === "draw"),
    endedAt: new Date(game.lastMoveAt).toISOString(),
    timeClass: TIME_CLASSES[game.speed] ?? "rapid",
    timeControl: clock
      ? `${clock.initial}${clock.increment ? `+${clock.increment}` : ""}`
      : daysPerTurn
        ? `1/${daysPerTurn * 86400}`
        : "-",
    rated: game.rated,
    opening: readLichessOpening(game.opening),
    startFen: readHeader(game.pgn, "FEN"),
    moves,
    clocks,
    finalFen: game.lastFen ?? "",
    pgn: game.pgn,
    url: `https://lichess.org/${game.id}`,
  };
};

const toGamePlayer = (side: ApiSide): GamePlayer => ({
  name: getName(side),
  rating: side.rating,
  ratingAfter:
    side.rating === undefined
      ? undefined
      : side.rating + (side.ratingDiff ?? 0),
  title: side.user?.title,
});

const getName = (side: ApiSide): string => {
  if (side.user) return side.user.name;
  return side.aiLevel ? `Stockfish level ${side.aiLevel}` : "Anonymous";
};

const UNFINISHED_STATUSES = ["created", "started", "aborted", "noStart"];

const getEnding = (game: ApiGame, isDraw: boolean): GameEnding => {
  switch (game.status) {
    case "mate":
      return "checkmate";
    case "resign":
      return "resignation";
    case "outoftime":
      return isDraw ? "insufficient-material" : "time";
    // Lichess's name for a player who left the game.
    case "timeout":
      return "abandoned";
    case "stalemate":
      return "stalemate";
    case "insufficientMaterialClaim":
      return "insufficient-material";
    case "draw":
      return getDrawReason(game.pgn ?? "");
    default:
      return "unknown";
  }
};

const TIME_CLASSES: Record<string, TimeClass | undefined> = {
  ultraBullet: "bullet",
  bullet: "bullet",
  blitz: "blitz",
  rapid: "rapid",
  classical: "classical",
  correspondence: "daily",
};

interface ApiUser {
  username: string;
  disabled?: boolean;
  count?: { all: number };
  perfs?: Record<string, { rating: number; games: number } | undefined>;
}

interface ApiSide {
  user?: { name: string; title?: string };
  rating?: number;
  ratingDiff?: number;
  aiLevel?: number;
}

interface ApiGame {
  id: string;
  variant: string;
  speed: string;
  rated: boolean;
  status: string;
  createdAt: number;
  lastMoveAt: number;
  winner?: "white" | "black";
  players: { white: ApiSide; black: ApiSide };
  opening?: { name: string; eco?: string };
  clock?: { initial: number; increment: number };
  daysPerTurn?: number;
  lastFen?: string;
  pgn?: string;
}
