import { spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";
import { UciEngine } from "@/lib/engine/uciEngine";
import { EngineWorker } from "@/types/engine";
import { EngineName } from "@/types/enums";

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

/** The same engine files the app serves, run by Node instead of a browser. */
export const createNodeEngine = () =>
  UciEngine.create(
    EngineName.Stockfish19Lite,
    "/engines/stockfish-19.0.2/stockfish-19-lite-single.js",
    createNodeWorker
  );
