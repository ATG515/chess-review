import { expect, it } from "vitest";
import type { EngineWorker } from "@/types/engine";
import { sendCommandsToWorker, splitSearches } from "./worker";

it("starts each search when the one before it is done", async () => {
  const sent: string[] = [];
  const worker: EngineWorker = {
    isReady: true,
    uci: (command) => sent.push(command),
    listen: () => null,
    terminate: () => {},
  };
  const answer = sendCommandsToWorker(
    worker,
    [
      "ucinewgame",
      "go nodes 10",
      "setoption name MultiPV value 1",
      "go nodes 5",
    ],
    "bestmove"
  );
  expect(sent).toEqual(["ucinewgame", "go nodes 10"]);

  worker.listen("info depth 1");
  worker.listen("bestmove e2e4");
  expect(sent.slice(2)).toEqual([
    "setoption name MultiPV value 1",
    "go nodes 5",
  ]);

  worker.listen("bestmove d2d4");
  expect(splitSearches(await answer)).toEqual([
    ["info depth 1", "bestmove e2e4"],
    ["bestmove d2d4"],
  ]);
});
