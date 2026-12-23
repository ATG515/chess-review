import { Chess } from "chess.js";
import type { Opening } from "@/core";

/** No opening in the list is longer than this many half-moves. */
const LONGEST = 40;

let names: Map<string, string> | undefined;

/** The list is large, so it is only downloaded once a game has started. */
export async function loadOpenings(): Promise<void> {
  if (names) return;
  const { openings } = await import("@/data/openings");
  names = new Map(openings.map(({ fen, name }) => [fen, name]));
}

/** The last named position the game passed through. */
export function findOpening(moves: readonly string[]): Opening | undefined {
  if (!names) return undefined;
  const chess = new Chess();
  let found: string | undefined;
  for (const move of moves.slice(0, LONGEST)) {
    chess.move(move);
    found = names.get(chess.fen().split(" ")[0]) ?? found;
  }
  if (!found) return undefined;
  const name = found.replace(/'/g, "’");
  return { name, family: name.split(/[:,]/)[0].trim() };
}
