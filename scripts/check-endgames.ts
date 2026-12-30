/**
 * Checks src/lib/endgames against exact endgame tables: every good move and
 * every move of a model line keeps the goal, and every mistake gives it away.
 * It asks chessdb.cn, so it isn't a test. Run it after changing a position:
 *
 *   node --experimental-strip-types scripts/check-endgames.ts [type]
 *
 * Boards with more than 7 pieces aren't in the tables. It lists how many it
 * left out, and those need an engine.
 */
import { Chess } from "chess.js";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

interface Move {
  san: string;
}
interface Position {
  id: string;
  fen: string;
  goal: "win" | "draw";
  line: string[];
  notes: { fen: string; good: Move[]; mistakes: Move[] }[];
}

const folder = path.join(import.meta.dirname, "../src/lib/endgames/positions");
const known = new Map<string, Map<string, string>>();

/** The result of every move for the side that plays it: W, D or L. */
async function results(fen: string) {
  const key = `${fen.split(" ").slice(0, 4).join(" ")} 0 1`;
  const found = known.get(key);
  if (found) return found;
  const url = `https://www.chessdb.cn/cdb.php?action=queryall&json=1&board=${encodeURIComponent(key)}`;
  const answer = (await (await fetch(url)).json()) as {
    moves?: { san: string; note: string }[];
  };
  const moves = new Map(
    (answer.moves ?? []).map(({ san, note }) => [
      san,
      /\(([WDL])-/.exec(note)?.[1] ?? "",
    ])
  );
  known.set(key, moves);
  return moves;
}

const pieces = (fen: string) =>
  fen.split(" ")[0].replace(/[^a-z]/gi, "").length;

const only = process.argv[2];
const files = readdirSync(folder).filter(
  (file) => !only || file === `${only}.json`
);
let checked = 0;
let skipped = 0;
let wrong = 0;

for (const file of files) {
  const positions = JSON.parse(
    readFileSync(path.join(folder, file), "utf8")
  ) as Position[];
  for (const { id, fen, goal, line, notes } of positions) {
    const check = async (at: string, san: string, keeps: boolean) => {
      if (pieces(at) > 7) return void skipped++;
      const result = (await results(at)).get(san);
      const kept = result === "W" || (goal === "draw" && result === "D");
      checked++;
      if (result && kept === keeps) return;
      wrong++;
      console.log(`${id}: ${san} is ${result || "unknown"} in ${at}`);
    };
    const chess = new Chess(fen);
    for (const [ply, san] of line.entries()) {
      if (ply % 2 === 0) await check(chess.fen(), san, true);
      chess.move(san);
    }
    for (const note of notes) {
      for (const { san } of note.good) await check(note.fen, san, true);
      for (const { san } of note.mistakes) await check(note.fen, san, false);
    }
  }
}

console.log(
  `${checked} moves checked, ${wrong} wrong, ${skipped} not in the tables`
);
process.exitCode = wrong ? 1 : 0;
