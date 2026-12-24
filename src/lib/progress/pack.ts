import type { EngineLine, GameAnalysis, GameRecord } from "@/core";
import { MOVE_QUALITIES } from "@/core";
import { getLineWinPercentage } from "@/lib/engine/helpers/winPercentage";
import { movesAndClocks, positionHeader } from "./pgn";

/**
 * Packs games and analysis for the account, where storage is what runs out
 * first. What can be worked out from the rest is left out, and the remainder is
 * compressed. Each pack is checked by unpacking it: anything that wouldn't come
 * back the same is kept as plain compressed JSON instead.
 *
 * Every pack starts with a byte naming its format. Never change what an
 * existing number means, because saved games keep it: add a new number.
 */
enum Format {
  Json = 1,
  Game = 2,
  Analysis = 3,
}

/** Compression happens off the page's thread. */
const pipe = async (
  bytes: Uint8Array<ArrayBuffer>,
  through: CompressionStream | DecompressionStream
) =>
  new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(through)
    ).arrayBuffer()
  );

const compress = async (format: Format, body: Uint8Array<ArrayBuffer>) => {
  const packed = await pipe(body, new CompressionStream("deflate-raw"));
  const result = new Uint8Array(packed.length + 1);
  result[0] = format;
  result.set(packed, 1);
  return result;
};

const decompress = (packed: Uint8Array) =>
  pipe(
    new Uint8Array(packed.subarray(1)),
    new DecompressionStream("deflate-raw")
  );

const encodeText = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value));

const decodeText = (bytes: Uint8Array) =>
  JSON.parse(new TextDecoder().decode(bytes));

/** Equal, with a missing field the same as an undefined one, and allowing for
 * the last digit of a calculation differing between browsers. */
export const isSame = (a: unknown, b: unknown): boolean => {
  if (typeof a === "number" && typeof b === "number") {
    return Math.abs(a - b) < 1e-9;
  }
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) {
    return a === b;
  }
  const [x, y] = [a, b] as Record<string, unknown>[];
  return (
    Array.isArray(a) === Array.isArray(b) &&
    [...new Set([...Object.keys(x), ...Object.keys(y)])].every((key) =>
      isSame(x[key], y[key])
    )
  );
};

// Games -----------------------------------------------------------------------

/** A game without what its PGN already says. */
type ShortGame = Omit<GameRecord, "moves" | "clocks" | "finalFen">;

const lengthenGame = (short: ShortGame): GameRecord => ({
  ...movesAndClocks(short.pgn),
  finalFen: positionHeader(short.pgn) ?? "",
  ...short,
});

export const packGame = (game: GameRecord) => {
  const fromPgn = lengthenGame({ pgn: game.pgn } as ShortGame);
  // A copy as JSON would keep it, without fields set to undefined.
  const short: Partial<GameRecord> = JSON.parse(JSON.stringify(game));
  if (isSame(fromPgn.moves, game.moves)) delete short.moves;
  if (isSame(fromPgn.clocks, game.clocks)) delete short.clocks;
  if (fromPgn.finalFen === game.finalFen) delete short.finalFen;

  return isSame(lengthenGame(short as ShortGame), game)
    ? compress(Format.Game, encodeText(short))
    : compress(Format.Json, encodeText(game));
};

export const unpackGame = async (packed: Uint8Array): Promise<GameRecord> => {
  const content = decodeText(await decompress(packed));
  switch (packed[0]) {
    case Format.Json:
      return content;
    case Format.Game:
      return lengthenGame(content);
    default:
      throw new Error(`Unknown game format ${packed[0]}`);
  }
};

// Analysis --------------------------------------------------------------------

interface AnalysisColumns {
  text: {
    rest: Omit<GameAnalysis, "positions" | "moves">;
    linesPerPosition: number[];
    /** Per line: the score, whether it counts moves to mate, and the depth. */
    scores: number[];
    mates: (0 | 1)[];
    depths: number[];
    movesPerLine: number[];
    whiteStarts: boolean;
    /** Per move, a place in MOVE_QUALITIES. */
    qualities: number[];
    /** Best moves that aren't simply the first move of the best line. */
    otherBestMoves: Record<number, string | null>;
  };
  /** Two bytes per engine move. See `moveBytes`. */
  moves: Uint8Array;
}

export const packAnalysis = (analysis: GameAnalysis) => {
  const columns = toColumns(analysis);
  if (!isSame(fromColumns(columns), analysis)) {
    return compress(Format.Json, encodeText(analysis));
  }

  // The length of the text, then the text, then the moves.
  const text = encodeText(columns.text);
  const body = new Uint8Array(4 + text.length + columns.moves.length);
  new DataView(body.buffer).setUint32(0, text.length);
  body.set(text, 4);
  body.set(columns.moves, 4 + text.length);
  return compress(Format.Analysis, body);
};

export const unpackAnalysis = async (
  packed: Uint8Array
): Promise<GameAnalysis> => {
  const body = await decompress(packed);
  switch (packed[0]) {
    case Format.Json:
      return decodeText(body);
    case Format.Analysis: {
      const textEnd = 4 + new DataView(body.buffer).getUint32(0);
      return fromColumns({
        text: decodeText(body.subarray(4, textEnd)),
        moves: body.subarray(textEnd),
      });
    }
    default:
      throw new Error(`Unknown analysis format ${packed[0]}`);
  }
};

const toColumns = (analysis: GameAnalysis): AnalysisColumns => {
  const { positions, moves, ...rest } = analysis;
  const lines = positions.flatMap((position) => position.lines);

  return {
    text: {
      rest,
      linesPerPosition: positions.map((position) => position.lines.length),
      scores: lines.map((line) => line.mate ?? line.cp ?? 0),
      mates: lines.map((line) => (line.mate === undefined ? 0 : 1)),
      depths: lines.map((line) => line.depth),
      movesPerLine: lines.map((line) => line.moves.length),
      whiteStarts: moves[0]?.side !== "black",
      qualities: moves.map((move) => MOVE_QUALITIES.indexOf(move.quality)),
      otherBestMoves: Object.fromEntries(
        moves.flatMap(({ bestMove }, i) =>
          bestMove === positions[i]?.lines[0]?.moves[0]
            ? []
            : [[i, bestMove ?? null]]
        )
      ),
    },
    moves: Uint8Array.from(
      lines.flatMap((line) => line.moves.flatMap(moveBytes))
    ),
  };
};

const fromColumns = ({ text, moves: bytes }: AnalysisColumns): GameAnalysis => {
  let lineIndex = 0;
  let byteIndex = 0;

  const nextLine = (): EngineLine => {
    const i = lineIndex++;
    const moves = Array.from({ length: text.movesPerLine[i] }, () =>
      moveFromBytes(bytes[byteIndex++], bytes[byteIndex++])
    );
    const score = text.mates[i]
      ? { mate: text.scores[i] }
      : { cp: text.scores[i] };
    const depth = text.depths[i];
    const whiteWinChance = getLineWinPercentage({
      ...score,
      pv: moves,
      depth,
      multiPv: 1,
    });
    return { moves, depth, whiteWinChance, ...score };
  };

  // Some saved games hold one more name: a miss, which is now a mistake.
  const qualityAt = (place: number) => MOVE_QUALITIES[place] ?? "mistake";

  const positions = text.linesPerPosition.map((length) => ({
    lines: Array.from({ length }, nextLine),
  }));

  return {
    ...text.rest,
    positions,
    moves: text.qualities.map((quality, i) => {
      const side = (i % 2 === 0) === text.whiteStarts ? "white" : "black";
      const chance = (position: number) => {
        const white = positions[position]?.lines[0]?.whiteWinChance ?? NaN;
        return side === "white" ? white : 100 - white;
      };
      const bestMove =
        i in text.otherBestMoves
          ? text.otherBestMoves[i]
          : positions[i]?.lines[0]?.moves[0];
      return {
        ply: i + 1,
        side,
        quality: qualityAt(quality),
        ...(bestMove && { bestMove }),
        winChanceBefore: chance(i),
        winChanceAfter: chance(i + 1),
      };
    }),
  };
};

const PROMOTIONS = "qrbn";

/** From and to squares, 0 to 63, with a promotion in their spare bits. */
const moveBytes = (uci: string) => {
  const square = (file: number) =>
    uci.charCodeAt(file) - 97 + 8 * (Number(uci[file + 1]) - 1);
  return uci[4]
    ? [square(0) | (PROMOTIONS.indexOf(uci[4]) << 6), square(2) | 128]
    : [square(0), square(2)];
};

const moveFromBytes = (from: number, to: number) => {
  const name = (square: number) =>
    String.fromCharCode(97 + (square % 8)) + (Math.floor(square / 8) + 1);
  return (
    name(from & 63) + name(to & 63) + (to & 128 ? PROMOTIONS[from >> 6] : "")
  );
};
