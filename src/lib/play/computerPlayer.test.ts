import { spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EngineWorker } from "@/types/engine";
import { ComputerPlayer } from "./computerPlayer";
import { fromUci } from "./game";
import { LEVELS } from "./levels";
import { NORMAL_START } from "./startPosition";

/** The engine file the app serves, run by Node instead of a browser. */
const createNodeWorker = (enginePath: string): EngineWorker => {
  const child = spawn(process.execPath, [
    path.join(process.cwd(), "public", enginePath),
  ]);
  const worker: EngineWorker = {
    isReady: false,
    uci: (command) => child.stdin.write(`${command}\n`),
    listen: () => null,
    terminate: () => child.kill(),
  };
  createInterface({ input: child.stdout }).on("line", (line) =>
    worker.listen(line.trim())
  );
  return worker;
};

let player: ComputerPlayer;
afterEach(() => player.close());

const createPlayer = () =>
  (player = new ComputerPlayer({ createWorker: createNodeWorker }));

const start = { level: "beginner", startFen: NORMAL_START, moves: [] } as const;

describe("the computer, with the real engine", () => {
  it("plays legal moves at every level, one level after another", async () => {
    createPlayer();
    const chess = new Chess();
    const moves: string[] = [];

    for (const { id } of [...LEVELS, ...LEVELS]) {
      const uci = await player.chooseMove({
        level: id,
        startFen: NORMAL_START,
        moves,
      });
      // chess.js throws when a move isn't legal.
      moves.push(chess.move(fromUci(uci)).lan);
    }
    expect(moves).toHaveLength(12);
  }, 60_000);

  it.each(LEVELS.map(({ id }) => id))(
    "answers when there is only one legal move (%s)",
    async (level) => {
      createPlayer();
      const move = await player.chooseMove({
        level,
        startFen: "k7/8/1K6/8/8/8/8/7R b - - 0 1",
        moves: [],
      });
      expect(move).toBe("a8b8");
    },
    30_000
  );

  it("finds checkmate at the highest level", async () => {
    createPlayer();
    const move = await player.chooseMove({
      level: "unbeatable",
      startFen: "7k/R7/8/8/8/8/8/KR6 w - - 0 1",
      moves: [],
    });
    expect(move).toBe("b1b8");
  }, 30_000);

  it("stops when asked, and answers the next request properly", async () => {
    createPlayer();
    await player.prepare();
    const leaving = new AbortController();
    const first = player.chooseMove(
      { ...start, level: "unbeatable" },
      leaving.signal
    );
    const second = player.chooseMove({
      level: "unbeatable",
      startFen: "7k/R7/8/8/8/8/8/KR6 w - - 0 1",
      moves: [],
    });
    setTimeout(() => leaving.abort(), 50);

    await expect(first).rejects.toThrow();
    expect(await second).toBe("b1b8");
  }, 30_000);

  it("can be used again at once after closing in the middle of a move", async () => {
    createPlayer();
    await player.prepare();
    player.chooseMove({ ...start, level: "unbeatable" }).catch(() => undefined);
    await Promise.resolve();
    player.close();

    expect(await player.chooseMove(start)).toMatch(/^[a-h]\d[a-h]\d$/);
  }, 5_000);
});

describe("an engine that gets stuck", () => {
  it("gives up after a while, and starts a new one next time", async () => {
    const terminate = vi.fn();
    const createSilentWorker = (): EngineWorker => ({
      isReady: false,
      uci: () => undefined,
      listen: () => null,
      terminate,
    });
    const createWorker = vi
      .fn(createNodeWorker)
      .mockImplementationOnce(createSilentWorker);
    player = new ComputerPlayer({ createWorker, startTimeoutMs: 2_000 });

    await expect(player.chooseMove(start)).rejects.toThrow("didn't answer");
    expect(terminate).toHaveBeenCalledOnce();
    expect(await player.chooseMove(start)).toMatch(/^[a-h]\d[a-h]\d$/);
  }, 30_000);
});
