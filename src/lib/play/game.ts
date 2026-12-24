import { Chess, Color, Move, Square } from "chess.js";
import { APP } from "@/config/app";
import type { GameRecord, Opening, Side } from "@/core";
import { getLevel } from "./levels";
import { NORMAL_START } from "./startPosition";
import { getTimeControl } from "./timeControls";
import { ComputerGame, Outcome, PlayedMove, PlaySettings } from "./types";

export const createGame = (
  settings: PlaySettings,
  { random = Math.random, now = new Date() } = {}
): ComputerGame => {
  const { side, timeControl } = settings;

  return {
    id: `computer:${crypto.randomUUID()}`,
    settings,
    userSide: side === "random" ? (random() < 0.5 ? "white" : "black") : side,
    moves: [],
    resigned: false,
    startedAt: now.toISOString(),
    ...(timeControl && {
      clock: { leftMs: getTimeControl(timeControl).start * 1000, paidUpTo: 0 },
    }),
  };
};

/** Replays a stored game. It throws if a move isn't legal. */
export const replayGame = (
  game: ComputerGame
): { chess: Chess; moves: PlayedMove[] } => {
  const chess = new Chess(game.settings.startFen);
  const moves = game.moves.map((uci) =>
    describeMove(chess.move(fromUci(uci)), game.userSide)
  );
  return { chess, moves };
};

export const getSideToMove = (chess: Chess): Side => toSide(chess.turn());

/** Draws by repetition and by the fifty-move rule need no claim. */
export const getOutcome = (
  chess: Chess,
  {
    userSide,
    resigned,
    timedOut,
  }: Pick<ComputerGame, "userSide" | "resigned" | "timedOut">
): Outcome | undefined => {
  // Checkmate comes first: it counts even on the move that would otherwise
  // reach the fifty-move limit.
  if (chess.isCheckmate()) {
    return {
      result: getSideToMove(chess) === userSide ? "loss" : "win",
      ending: "checkmate",
    };
  }
  if (resigned) return { result: "loss", ending: "resignation" };
  if (timedOut) {
    // As the rules have it: a king alone can't win, not even on time.
    return isKingAlone(chess, userSide === "white" ? "b" : "w")
      ? { result: "draw", ending: "insufficient-material" }
      : { result: "loss", ending: "time" };
  }
  if (chess.isStalemate()) return { result: "draw", ending: "stalemate" };
  if (chess.isInsufficientMaterial()) {
    return { result: "draw", ending: "insufficient-material" };
  }
  if (chess.isThreefoldRepetition()) {
    return { result: "draw", ending: "repetition" };
  }
  if (chess.isDrawByFiftyMoves()) {
    return { result: "draw", ending: "fifty-moves" };
  }
  return undefined;
};

const isKingAlone = (chess: Chess, color: Color): boolean =>
  chess
    .board()
    .flat()
    .filter((piece) => piece?.color === color).length === 1;

/**
 * How many moves "Undo" takes back: the player's last move and everything
 * after it. 0 when the player hasn't moved yet.
 */
export const getUndoCount = (moves: PlayedMove[]): number => {
  const last = moves.map((move) => move.by).lastIndexOf("player");
  return last === -1 ? 0 : moves.length - last;
};

export const describeMove = (move: Move, userSide: Side): PlayedMove => {
  const side = toSide(move.color);
  return {
    by: side === userSide ? "player" : "computer",
    side,
    moveNumber: Number(move.before.split(" ")[5]),
    san: move.san,
    uci: move.lan,
    from: move.from,
    to: move.to,
    piece: move.piece,
    captured: move.captured,
    promotion: move.promotion,
  };
};

export const fromUci = (uci: string) => ({
  from: uci.slice(0, 2) as Square,
  to: uci.slice(2, 4) as Square,
  promotion: uci.slice(4) || undefined,
});

const toSide = (color: "w" | "b"): Side => (color === "w" ? "white" : "black");

const DRAWS: Partial<Record<Outcome["ending"], string>> = {
  stalemate: "Draw by stalemate",
  repetition: "Draw by threefold repetition",
  "insufficient-material": "Draw by insufficient material",
  "fifty-moves": "Draw by fifty-move rule",
};

export interface PlayerDetails {
  name?: string;
  rating?: number;
}

/** The finished game in the shape that Review games and the review use. */
export const toGameRecord = (
  game: ComputerGame,
  outcome: Outcome,
  { moves: playedMoves, finalFen }: { moves: PlayedMove[]; finalFen: string },
  {
    player = {},
    findOpening,
  }: {
    player?: PlayerDetails;
    /** Names the opening from the moves in standard notation. */
    findOpening?: (moves: string[]) => Opening | undefined;
  } = {}
): GameRecord => {
  const level = getLevel(game.settings.level);
  const { userSide } = game;
  const { startFen } = game.settings;
  const time =
    game.settings.timeControl && getTimeControl(game.settings.timeControl);
  const isNormalStart = startFen === NORMAL_START;
  const moves = playedMoves.map((move) => move.san);

  const user = {
    name: player.name || "You",
    ...(player.rating && { rating: player.rating }),
  };
  const computer = { name: "Computer", rating: level.rating };
  const [white, black] =
    userSide === "white" ? [user, computer] : [computer, user];

  const winner =
    outcome.result === "draw"
      ? "draw"
      : (outcome.result === "win") === (userSide === "white")
        ? "white"
        : "black";

  const date = game.startedAt.slice(0, 10).replaceAll("-", ".");
  const headers: Record<string, string | number | undefined> = {
    Event: `${APP.name} game`,
    Site: APP.name,
    Date: date,
    Round: "-",
    White: white.name,
    Black: black.name,
    Result: RESULTS[winner],
    WhiteElo: white.rating,
    BlackElo: black.rating,
    WhiteType: userSide === "white" ? "human" : "program",
    BlackType: userSide === "white" ? "program" : "human",
    UTCDate: date,
    UTCTime: game.startedAt.slice(11, 19),
    TimeControl: time?.id ?? "-",
    Termination:
      winner === "draw"
        ? DRAWS[outcome.ending]
        : `${(winner === "white" ? white : black).name} won ${outcome.ending === "time" ? "on" : "by"} ${outcome.ending}`,
    ...(!isNormalStart && { SetUp: 1, FEN: startFen }),
  };

  return {
    id: game.id,
    source: "computer",
    userSide,
    white,
    black,
    winner,
    ending: outcome.ending,
    endedAt: game.finishedAt ?? new Date().toISOString(),
    timeClass: time?.timeClass ?? "untimed",
    timeControl: time?.id ?? "-",
    rated: false,
    ...(isNormalStart ? { opening: findOpening?.(moves) } : { startFen }),
    moves,
    finalFen,
    pgn: writePgn(headers, playedMoves, RESULTS[winner]),
    computer: { levelId: level.id, approximateRating: level.rating },
  };
};

const RESULTS = { white: "1-0", black: "0-1", draw: "1/2-1/2" };

/**
 * chess.js can write a PGN too, but it replays the whole game to do so, which
 * is long enough to make the last move stutter on a phone.
 */
const writePgn = (
  headers: Record<string, string | number | undefined>,
  moves: PlayedMove[],
  result: string
): string => {
  const tags = Object.entries(headers)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `[${name} "${`${value}`.replace(/["\\]/g, "")}"]`);

  const text = moves.map(({ side, moveNumber, san }, i) => {
    if (side === "white") return `${moveNumber}. ${san}`;
    return i === 0 ? `${moveNumber}... ${san}` : san;
  });

  return `${tags.join("\n")}\n\n${[...text, result].join(" ")}`;
};
