import { afterEach, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import { getGameFromPgn } from "@/lib/chess";
import { analyseGame } from "@/lib/engine/analyseGame";
import type { UciEngine } from "@/lib/engine/uciEngine";
import { OPERA_GAME } from "./games";
import { createNodeEngine } from "./nodeEngine";

let engine: UciEngine | undefined;
afterEach(() => engine?.shutdown());

it("gives an analysis in the app's own shape", async () => {
  const chess = getGameFromPgn(OPERA_GAME);
  const game: GameRecord = {
    id: "pgn:opera",
    source: "pgn",
    userSide: null,
    white: { name: "Morphy" },
    black: { name: "Allies" },
    winner: "white",
    ending: "checkmate",
    endedAt: "1858-11-02T00:00:00Z",
    timeClass: "untimed",
    timeControl: "-",
    rated: false,
    moves: chess.history(),
    finalFen: chess.fen(),
    pgn: OPERA_GAME,
  };
  engine = await createNodeEngine();
  const analysis = await analyseGame(engine, game, { preset: "quick" });

  expect(analysis.positions).toHaveLength(game.moves.length + 1);
  expect(analysis.moves).toHaveLength(game.moves.length);
  expect(analysis.moves[0]).toMatchObject({ ply: 1, side: "white" });
  expect(analysis.moves[31]).toMatchObject({
    side: "black",
    quality: "forced",
  });
  expect(analysis.moves[32]).toMatchObject({
    side: "white",
    winChanceAfter: 100,
  });
}, 60_000);
