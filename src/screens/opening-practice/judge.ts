import { Chess } from "chess.js";
import type { GameRecord, MoveQuality, Side } from "@/core";
import { analyseGame, replay } from "@/lib/engine/analyseGame";
import type { UciEngine } from "@/lib/engine/uciEngine";
import { explainMove } from "@/lib/explain";
import type { CourseMove } from "@/lib/learn";
import type { Tried } from "./practice";

const WRONG: MoveQuality[] = ["inaccuracy", "mistake", "blunder"];

/** "Develops and attacks e4" as the end of a sentence about the move. */
export const sayWhat = (san: string, why: string) =>
  `${san.startsWith("O-O") ? "Castling" : `Your ${san}`} ${why.charAt(0).toLowerCase()}${why.slice(1).replace(/\.$/, "")}.`;

/**
 * Judges a move that isn't the line's. A move the course knows is sound. The
 * engine looks at any other for about a second, and says what is wrong with it.
 */
export const judge = async (
  { fen, uci, side }: { fen: string; uci: string; side: Side },
  /** The course's own moves in this position. */
  known: CourseMove[],
  getEngine: () => Promise<UciEngine>
): Promise<Tried> => {
  const chess = new Chess(fen);
  const { san } = chess.move(uci);
  const tried = { san, uci, fen: chess.fen() };

  const other = known.find((move) => move.san === san);
  if (other) return { ...tried, sound: true, text: sayWhat(san, other.why) };

  const game = asGame(fen, san, side);
  const analysis = await analyseGame(await getEngine(), game, {
    preset: "quick",
  });
  const sound = !WRONG.includes(analysis.moves[0].quality);
  const { text } = explainMove(
    { ...replay(game), analysis, userSide: side },
    1,
    { opponentAsThey: true }
  );
  return {
    ...tried,
    sound,
    text,
    reply: sound ? undefined : analysis.positions[1]?.lines[0]?.moves[0],
  };
};

/** The engine reads games, so one move becomes a game of one move. */
const asGame = (startFen: string, san: string, side: Side): GameRecord => ({
  id: "pgn:opening-practice",
  source: "pgn",
  userSide: side,
  white: { name: "White" },
  black: { name: "Black" },
  winner: null,
  ending: "unknown",
  endedAt: new Date(0).toISOString(),
  timeClass: "untimed",
  timeControl: "-",
  rated: false,
  startFen,
  moves: [san],
  finalFen: startFen,
  pgn: "",
});
