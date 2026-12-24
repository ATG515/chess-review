import type { EngineLine, GameEnding, MoveQuality, Side } from "@/core";
import type { AboutGame } from "../summary";
import type { GameToExplain } from "../types";

/** Something a language model is asked to put into words. */
export interface WordingItem {
  /** A move that went wrong, or a move that was hard to find. */
  kind: "mistake" | "find";
  ply: number;
}

/**
 * What is sent to the server. Moves, scores and clocks only, never who played
 * or where the game came from.
 */
export interface WordingRequest {
  startFen: string;
  uciMoves: string[];
  userSide: GameToExplain["userSide"];
  /** White's win chance on every board, 0 to 100. */
  chances: number[];
  /** By ply: the engine's best lines on the boards that the items need. */
  lines: Record<number, EngineLine[]>;
  /** By ply, for every move worth naming in the summary. */
  qualities: Record<number, MoveQuality>;
  items: WordingItem[];
  about: AboutGame;
}

export interface WordingResponse {
  /** By `wordingKey`. One is missing when its text wasn't good enough. */
  texts: Record<string, string>;
}

/**
 * "why" is about the move that was played, "better" about the one that should
 * have been, and "story" about the whole game.
 */
export const wordingKey = (kind: "why" | "better", ply: number) =>
  `${kind}:${ply}`;
export const STORY_KEY = "story";

const MISTAKES = 5;
const FINDS = 3;
const MAX_ITEMS = MISTAKES + FINDS;
/** Win chance given away, in percentage points. */
const MIN_LOSS = 10;
/** How much worse the second best move must be for the best to be a find. */
const MIN_GAP = 15;
const MAX_LINE = 9;
const MAX_LINES = 2;
const MAX_PLIES = 600;
const NAMED: MoveQuality[] = [
  "brilliant",
  "great",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

/**
 * Asks about the player's biggest mistakes and best finds, and about the game
 * as a whole. For a game between other people, about both sides.
 */
export const toWordingRequest = (
  game: GameToExplain,
  about: AboutGame
): WordingRequest | undefined => {
  const { fens, uciMoves, userSide, analysis } = game;
  const { positions } = analysis;
  if (uciMoves.length < 2 || uciMoves.length > MAX_PLIES) return undefined;

  const isMine = (side: Side) => side === userSide;
  const mistakes = analysis.moves
    .map((move) => ({
      ...move,
      lost: move.winChanceBefore - move.winChanceAfter,
    }))
    .filter(({ lost }) => lost >= MIN_LOSS)
    .sort(
      (a, b) =>
        Number(isMine(b.side)) - Number(isMine(a.side)) || b.lost - a.lost
    )
    .slice(0, MISTAKES);
  const finds = analysis.moves
    .filter(({ side }) => !userSide || isMine(side))
    .map(({ ply, winChanceAfter }) => ({
      ply,
      winChanceAfter,
      gap: gapAt(game, ply),
    }))
    // Finding the least bad move in a lost game isn't worth a word.
    .filter(({ gap, winChanceAfter }) => gap >= MIN_GAP && winChanceAfter > 25)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, FINDS);

  const lines: WordingRequest["lines"] = {};
  const items: WordingItem[] = [];
  const add = (kind: WordingItem["kind"], ply: number) => {
    if (!positions[ply - 1].lines[0]?.moves.length) return;
    for (const at of [ply - 1, ply]) {
      lines[at] = positions[at].lines.slice(0, MAX_LINES).map(shorten);
    }
    items.push({ kind, ply });
  };
  for (const { ply } of mistakes) add("mistake", ply);
  for (const { ply } of finds) add("find", ply);

  let last = 50;
  return {
    startFen: fens[0],
    uciMoves,
    userSide,
    chances: positions.map((position) => {
      last = Math.round(position.lines[0]?.whiteWinChance ?? last);
      return last;
    }),
    lines,
    qualities: Object.fromEntries(
      analysis.moves
        .filter(({ quality }) => NAMED.includes(quality))
        .map(({ ply, quality }) => [ply, quality])
    ),
    items,
    about: {
      winner: about.winner,
      ending: about.ending,
      timeControl: about.timeControl,
      clocks: about.clocks,
    },
  };
};

/** How far the second best move falls behind, when the best was played. */
const gapAt = ({ analysis, uciMoves, fens }: GameToExplain, ply: number) => {
  const [best, second] = analysis.positions[ply - 1].lines;
  if (!second || best.moves[0] !== uciMoves[ply - 1]) return 0;
  // Taking back is the only good move often enough, and easy to see.
  const previous = uciMoves[ply - 2];
  const takesBack =
    previous?.slice(2, 4) === best.moves[0].slice(2, 4) &&
    pieceCount(fens[ply - 1]) < pieceCount(fens[ply - 2]);
  return takesBack ? 0 : Math.abs(best.whiteWinChance - second.whiteWinChance);
};

const pieceCount = (fen: string) =>
  fen.split(" ")[0].replace(/[^a-z]/gi, "").length;

const shorten = (line: EngineLine): EngineLine => ({
  ...line,
  moves: line.moves.slice(0, MAX_LINE),
});

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const ENDINGS: GameEnding[] = [
  "checkmate",
  "resignation",
  "time",
  "abandoned",
  "stalemate",
  "repetition",
  "insufficient-material",
  "fifty-moves",
  "agreement",
  "unknown",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isMoves = (value: unknown, max: number): value is string[] =>
  Array.isArray(value) &&
  value.length <= max &&
  value.every((move) => typeof move === "string" && UCI.test(move));

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isOptionalNumber = (value: unknown) =>
  value === undefined || isNumber(value);

const isLine = (value: unknown): value is EngineLine =>
  isRecord(value) &&
  isMoves(value.moves, MAX_LINE) &&
  isNumber(value.whiteWinChance) &&
  isOptionalNumber(value.cp) &&
  isOptionalNumber(value.mate);

const isLines = (value: unknown) =>
  Array.isArray(value) && value.length <= MAX_LINES && value.every(isLine);

const isSide = (value: unknown) => value === "white" || value === "black";

const isAbout = (value: unknown, plies: number): value is AboutGame => {
  if (!isRecord(value)) return false;
  const { winner, ending, timeControl, clocks } = value;
  return (
    (winner === null || winner === "draw" || isSide(winner)) &&
    ENDINGS.includes(ending as GameEnding) &&
    typeof timeControl === "string" &&
    /^[\d+/-]{1,20}$/.test(timeControl) &&
    (clocks === undefined ||
      (Array.isArray(clocks) &&
        clocks.length <= plies &&
        clocks.every(isNumber)))
  );
};

/**
 * True when a request holds nothing but moves, scores and clocks, so that the
 * server can't be used to send any other text to the model.
 */
export const isWordingRequest = (value: unknown): value is WordingRequest => {
  if (!isRecord(value)) return false;
  const { startFen, uciMoves, userSide, chances, lines, qualities, items } =
    value;
  if (typeof startFen !== "string" || startFen.length > 100) return false;
  if (!isMoves(uciMoves, MAX_PLIES) || uciMoves.length < 2) return false;
  if (userSide !== null && !isSide(userSide)) return false;
  if (
    !Array.isArray(chances) ||
    chances.length !== uciMoves.length + 1 ||
    !chances.every(isNumber)
  ) {
    return false;
  }
  if (!isRecord(lines) || !Object.values(lines).every(isLines)) return false;
  if (
    !isRecord(qualities) ||
    !Object.entries(qualities).every(
      ([ply, quality]) =>
        Number(ply) >= 1 &&
        Number(ply) <= uciMoves.length &&
        NAMED.includes(quality as MoveQuality)
    )
  ) {
    return false;
  }
  if (!isAbout(value.about, uciMoves.length)) return false;
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return false;
  return items.every((item) => {
    if (!isRecord(item) || !Number.isInteger(item.ply)) return false;
    const ply = item.ply as number;
    if (ply < 1 || ply > uciMoves.length) return false;
    const before = lines[ply - 1] as EngineLine[] | undefined;
    if (!before?.[0]?.moves.length || !lines[ply]) return false;
    return item.kind === "mistake" || item.kind === "find";
  });
};
