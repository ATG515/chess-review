import { expect, it } from "vitest";
import type { EngineWorker } from "@/types/engine";
import { EngineName } from "@/types/enums";
import type { PositionEval } from "@/types/eval";
import { UciEngine } from "./uciEngine";
import type { AnalysisPreset } from "./presets";

// White's only good move is to step up from the back rank.
const FENS = [
  "7k/8/8/8/8/8/4PP2/6K1 w - - 0 1",
  "7k/8/8/8/8/8/4PPK1/8 b - - 1 1",
];

/** An engine that finds one good move at first, and two when it looks longer. */
const createWorker = (searches: string[]) => (): EngineWorker => {
  let fen = "";
  const worker: EngineWorker = {
    isReady: false,
    listen: () => null,
    terminate: () => {},
    uci: (command) => {
      const say = (...lines: string[]) =>
        queueMicrotask(() => lines.forEach((line) => worker.listen(line)));
      if (command === "uci") say("uciok");
      if (command === "isready") say("readyok");
      if (command.startsWith("position fen ")) fen = command.slice(13);
      if (!command.startsWith("go nodes ")) return;
      const nodes = command.slice(9);
      searches.push(`${FENS.indexOf(fen)}: ${nodes}`);
      if (fen === FENS[1]) {
        return say(
          "info depth 9 multipv 1 score cp 0 pv h8g7",
          "bestmove h8g7"
        );
      }
      const other = nodes === "150000" ? -500 : -10;
      say(
        "info depth 9 multipv 1 score cp 0 pv g1g2",
        `info depth 9 multipv 2 score cp ${other} pv g1h1`,
        "bestmove g1g2"
      );
    },
  };
  return worker;
};

const check = async (
  preset: AnalysisPreset,
  finished?: Map<string, PositionEval>
) => {
  const searches: string[] = [];
  const engine = await UciEngine.create(
    EngineName.Stockfish19Lite,
    "",
    createWorker(searches)
  );
  const { positions } = await engine.evaluateGame({
    fens: FENS,
    uciMoves: ["g1g2"],
    preset,
    finished,
  });
  return { searches, name: positions[1].moveClassification };
};

it("looks longer before it calls a move great", async () => {
  const { searches, name } = await check("standard");
  expect(searches.filter((search) => search.endsWith(": 600000"))).toEqual([
    "0: 600000",
    "0: 600000",
    "1: 600000",
    "1: 600000",
  ]);
  expect(name).toBe("best");
});

it("doesn't look longer again when it carries on", async () => {
  const finished = new Map<string, PositionEval>();
  await check("standard", finished);
  const { searches, name } = await check("standard", finished);
  expect(searches).toEqual([]);
  expect(name).toBe("best");
});

it("doesn't look longer in a quick check", async () => {
  const { searches } = await check("quick");
  expect(searches).toEqual(["0: 150000", "1: 150000"]);
});
