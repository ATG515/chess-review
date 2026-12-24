import { deflateRawSync, inflateRawSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { GameAnalysis } from "@/core";
import { analyseGame } from "@/lib/engine/analyseGame";
import type { UciEngine } from "@/lib/engine/uciEngine";
import { createNodeEngine } from "../../../tests/nodeEngine";
import { packAnalysis, packGame, unpackAnalysis, unpackGame } from "./pack";
import { makeAnalysis, makeGame } from "./testData";

const JSON_FORMAT = 1;

describe("packing a game", () => {
  it("gives back the same game, without storing what the PGN repeats", async () => {
    const game = makeGame("chesscom:1");
    const packed = await packGame(game);

    expect(packed[0]).not.toBe(JSON_FORMAT);
    expect(await unpackGame(packed)).toEqual(game);
  });

  it.each([
    ["no clock times", { clocks: undefined }],
    ["different clock times", { clocks: [1, 2, 3] }],
    ["moves the PGN doesn't have", { moves: ["d4"] }],
    ["no final position in the PGN", { pgn: "1. e4 e5 *" }],
    ["variations in the PGN", { pgn: "1. e4 (1. d4 d5) 1... e5 $1 *" }],
    ["a comment that looks like a move", { pgn: "1. e4 {2. Qh5 wins} e5 *" }],
  ])("gives back the same game with %s", async (_, change) => {
    const game = makeGame("pgn:1", change);
    expect(await unpackGame(await packGame(game))).toEqual(game);
  });

  it("keeps fields it doesn't know", async () => {
    const game = { ...makeGame("chesscom:1"), note: "é ♞" };
    expect(await unpackGame(await packGame(game))).toEqual(game);
  });
});

describe("packing an analysis", () => {
  let engine: UciEngine;
  beforeAll(async () => void (engine = await createNodeEngine()));
  afterAll(() => engine.shutdown());

  it.each(["quick", "standard"] as const)(
    "gives back a real %s analysis",
    async (preset) => {
      const game = makeGame("chesscom:1");
      const analysis = await analyseGame(engine, game, { preset });
      const packed = await packAnalysis(analysis);

      expect(packed[0]).not.toBe(JSON_FORMAT);
      expect(await unpackAnalysis(packed)).toEqual(analysis);
    },
    60_000
  );

  it("keeps promotions, mates and best moves that differ", async () => {
    const analysis = makeAnalysis("chesscom:1");
    analysis.positions[0].lines[0].moves = ["a7b8n", "h2h1r", "g7g8b", "e1g1"];
    analysis.moves[0].bestMove = undefined;
    const packed = await packAnalysis(analysis);

    expect(packed[0]).not.toBe(JSON_FORMAT);
    expect(await unpackAnalysis(packed)).toEqual(analysis);
  });

  it("reads a miss, which some games were saved with, as a mistake", async () => {
    const analysis = makeAnalysis("chesscom:1");
    const packed = await packAnalysis(analysis);
    const body = inflateRawSync(packed.subarray(1));
    const textEnd = 4 + body.readUInt32BE(0);
    const text = Buffer.from(
      body
        .subarray(4, textEnd)
        .toString()
        .replace(/"qualities":\[\d+/, '"qualities":[10')
    );
    const length = Buffer.alloc(4);
    length.writeUInt32BE(text.length);
    const old = Buffer.concat([length, text, body.subarray(textEnd)]);

    const { moves } = await unpackAnalysis(
      Uint8Array.from([packed[0], ...deflateRawSync(old)])
    );
    expect(moves[0].quality).toBe("mistake");
    expect(moves.slice(1)).toEqual(analysis.moves.slice(1));
  });

  it.each<[string, (analysis: GameAnalysis) => void]>([
    ["an unknown field", (a) => Object.assign(a, { note: "x" })],
    [
      "an unknown field on a line",
      (a) => Object.assign(a.positions[0].lines[0], { nodes: 5 }),
    ],
    ["another win chance", (a) => (a.moves[0].winChanceAfter = 12)],
    ["a position without lines", (a) => (a.positions[1].lines = [])],
    ["an odd move", (a) => (a.positions[0].lines[0].moves = ["0000"])],
    ["no moves", (a) => (a.moves = [])],
  ])("gives back an analysis with %s", async (_, change) => {
    const analysis = makeAnalysis("chesscom:1");
    change(analysis);
    expect(await unpackAnalysis(await packAnalysis(analysis))).toEqual(
      analysis
    );
  });
});
