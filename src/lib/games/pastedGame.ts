import { Chess, validateFen } from "chess.js";
import type {
  GameEnding,
  GameId,
  GameRecord,
  Opening,
  Side,
  TimeClass,
} from "@/core";
import { readHeader } from "./pgn";

export interface PastedGame {
  /** The player's side isn't known from the text. */
  game: GameRecord;
  /** The same game downloaded from its site, if it says where it was played. */
  siteId?: GameId;
}

export type PastedGameResult =
  ({ ok: true } & PastedGame) | { ok: false; message: string };

/** Far more than any real game, with all its comments. */
const LONGEST = 200_000;

export const readPastedNames = (text: string): Record<Side, string> => ({
  white: readName(text, "White"),
  black: readName(text, "Black"),
});

/**
 * Reads one game from pasted text: a PGN from any site, or only its moves.
 * Replays the game, so call it when the text is sent, not while typing.
 */
export const readPastedGame = (
  pasted: string,
  {
    findOpening,
    now = new Date(),
  }: {
    /** Names the opening from the moves in standard notation. */
    findOpening?: (moves: string[]) => Opening | undefined;
    now?: Date;
  } = {}
): PastedGameResult => {
  const text = firstGame(pasted.replace(/\r\n?/g, "\n").trim());
  if (!text) return problem("Paste the moves of a game.");
  if (text.length > LONGEST) return problem("This text is too long.");
  if (/^([1-8pnbrqk]+\/){7}[1-8pnbrqk]+(\s|$)/i.test(text)) {
    return problem("This is a position. Paste the moves of a whole game.");
  }

  const startFen = readHeader(text, "FEN");
  if (startFen && !validateFen(startFen).ok) {
    return problem("We can’t read the position this game starts from.");
  }

  const board = new Chess(startFen);
  const isNormalStart = board.fen() === new Chess().fen();
  const body = withoutVariations(text.replace(/^\s*\[.*\]\s*$/gm, ""));
  const tokens = body
    .replace(/\{[^}]*\}|;.*$/gm, " ")
    .replace(/\d+\s*\.+/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/[!?]+$/, ""))
    .filter((token) => token && !NOT_A_MOVE.test(token));

  for (const token of tokens) {
    try {
      // Some write castling with zeros.
      board.move(/^0-0/.test(token) ? token.replace(/0/g, "O") : token, {
        strict: false,
      });
    } catch {
      if (!board.history().length) {
        return problem("We can’t find any moves in this text.");
      }
      const dots = board.turn() === "w" ? "." : "…";
      return problem(
        `We can’t read “${token.slice(0, 12)}” at move ${board.moveNumber()}${dots} Check that move and try again.`
      );
    }
  }
  const moves = board.history();
  if (!moves.length) return problem("We can’t find any moves in this text.");

  const { winner, ending } = readResult(text, body, board);
  const timeControl = readHeader(text, "TimeControl") ?? "-";
  const names = readPastedNames(text);
  const player = (side: "White" | "Black", name: string) => {
    const rating = Number(readHeader(text, `${side}Elo`));
    return { name, ...(rating > 0 && { rating }) };
  };
  const white = player("White", names.white);
  const black = player("Black", names.black);
  const clocks = readClocks(body);
  const date = readDate(text, now);
  const result =
    winner === null
      ? "*"
      : { white: "1-0", black: "0-1", draw: "1/2-1/2" }[winner];

  const headers = {
    Event: readHeader(text, "Event"),
    Site: readHeader(text, "Site"),
    Date: readHeader(text, "Date"),
    White: white.name,
    Black: black.name,
    Result: result,
    WhiteElo: white.rating,
    BlackElo: black.rating,
    TimeControl: timeControl,
  };
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined) board.setHeader(name, `${value}`);
  }

  return {
    ok: true,
    siteId: readSiteId(text),
    game: {
      // The same game pasted twice is still one game.
      id: `pgn:${fingerprint(
        [startFen, white.name, black.name, headers.Date, ...moves].join(" ")
      )}`,
      source: "pgn",
      userSide: null,
      white,
      black,
      winner,
      ending,
      endedAt: date.toISOString(),
      timeClass: readTimeClass(timeControl),
      timeControl,
      rated: false,
      ...(isNormalStart
        ? { opening: findOpening?.(moves) }
        : { startFen: startFen }),
      moves,
      ...(clocks.length === moves.length && { clocks }),
      finalFen: board.fen(),
      pgn: board.pgn(),
    },
  };
};

const NOT_A_MOVE = /^(\$\d+|1-0|0-1|1\/2-1\/2|½-½|\*|e\.p\.)$/;

const problem = (message: string) => ({ ok: false as const, message });

/** A file can hold many games. They each start with their own headers. */
const firstGame = (text: string) => {
  const next = text.slice(1).search(/^\[Event /m);
  // Only when moves came before it, and not other headers.
  return next > 0 && /^\s*\d+\s*\./m.test(text.slice(0, next + 1))
    ? text.slice(0, next + 1)
    : text;
};

/** Takes out side lines in brackets, which can hold others. */
const withoutVariations = (text: string) => {
  let depth = 0;
  let isComment = false;
  let kept = "";
  for (const char of text) {
    if (char === "{") isComment = true;
    if (!isComment && char === "(") depth++;
    if (!depth) kept += char;
    if (!isComment && char === ")") depth = Math.max(0, depth - 1);
    if (char === "}") isComment = false;
  }
  return kept.replace(/\)/g, " ");
};

const readName = (text: string, side: "White" | "Black") => {
  const name = readHeader(text, side)?.trim();
  return name && !/^\?+$/.test(name) ? name.slice(0, 60) : side;
};

const readClocks = (body: string) =>
  [...body.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map(
    ([, hours, minutes, seconds]) =>
      Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
  );

const readResult = (
  text: string,
  body: string,
  board: Chess
): Pick<GameRecord, "winner" | "ending"> => {
  // The board knows best.
  if (board.isCheckmate()) {
    const winner = board.turn() === "w" ? "black" : "white";
    return { winner, ending: "checkmate" };
  }
  if (board.isStalemate()) return { winner: "draw", ending: "stalemate" };

  const written =
    body.match(/(1-0|0-1|1\/2-1\/2|½-½)\s*$/)?.[1] ??
    readHeader(text, "Result");
  if (written === "1-0" || written === "0-1") {
    return {
      winner: written === "1-0" ? "white" : "black",
      ending: readEnding(readHeader(text, "Termination") ?? ""),
    };
  }
  if (written !== "1/2-1/2" && written !== "½-½") {
    return { winner: null, ending: "unknown" };
  }
  return { winner: "draw", ending: readDraw(board) };
};

const readEnding = (termination: string): GameEnding => {
  if (/resign/i.test(termination)) return "resignation";
  if (/time/i.test(termination)) return "time";
  if (/abandon/i.test(termination)) return "abandoned";
  return "unknown";
};

const readDraw = (board: Chess): GameEnding => {
  if (board.isInsufficientMaterial()) return "insufficient-material";
  if (board.isThreefoldRepetition()) return "repetition";
  if (board.isDrawByFiftyMoves()) return "fifty-moves";
  return "agreement";
};

/** When it was played, or now when the text doesn't say. */
const readDate = (text: string, now: Date) => {
  const day = (
    readHeader(text, "UTCDate") ??
    readHeader(text, "Date") ??
    ""
  ).match(/^(\d{4})[.-](\d{2})[.-](\d{2})$/);
  if (!day) return now;
  const time = readHeader(text, "UTCTime")?.match(/^\d{2}:\d{2}:\d{2}$/)?.[0];
  const date = new Date(
    `${day[1]}-${day[2]}-${day[3]}T${time ?? "12:00:00"}.000Z`
  );
  return Number.isNaN(date.getTime()) || date > now ? now : date;
};

const DAY = 24 * 60 * 60;

/** The same limits as Lichess: the time for a game of 40 moves. */
const readTimeClass = (timeControl: string): TimeClass => {
  // "1/86400" is a day for each move. "40/7200:3600" is a long game.
  const perMove = /^\d+\/(\d+)$/.exec(timeControl)?.[1];
  if (Number(perMove) >= DAY) return "daily";
  if (timeControl.includes("/")) return "classical";
  const [, start, extra] = /^(\d+)(?:\+(\d+))?$/.exec(timeControl) ?? [];
  if (!start) return "untimed";
  const seconds = Number(start) + 40 * Number(extra ?? 0);
  if (seconds < 180) return "bullet";
  if (seconds < 480) return "blitz";
  return seconds < 1500 ? "rapid" : "classical";
};

const readSiteId = (text: string): GameId | undefined => {
  const chessCom = text.match(
    /^\[Link "https:\/\/www\.chess\.com\/(?:analysis\/)?(?:game\/)?(live|daily)\/(?:game\/)?(\d+)/m
  );
  if (chessCom) {
    const [, kind, number] = chessCom;
    // The same id as in chessCom.ts.
    return `chesscom:${kind === "live" ? "" : "daily-"}${number}`;
  }
  const lichess = text.match(
    /^\[(?:Site|GameId) "(?:https:\/\/lichess\.org\/)?(\w{8})(?:\w{4})?(?:\/\w+)?"\]/m
  )?.[1];
  return lichess && /lichess\.org/.test(text)
    ? `lichess:${lichess}`
    : undefined;
};

/** Short, and the same for the same text. Not for anything secret. */
const fingerprint = (text: string) => {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const char of text) {
    const code = char.codePointAt(0)!;
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
