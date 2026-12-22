import { EngineName } from "@/types/enums";
import { UciEngine } from "./uciEngine";
import { isWasmSupported } from "./shared";

export const ENGINE_PATH =
  "/engines/stockfish-19.0.2/stockfish-19-lite-single.js";

export const createStockfish = async (): Promise<UciEngine> => {
  if (!isWasmSupported()) {
    throw new Error("This browser cannot run the chess engine");
  }

  return UciEngine.create(EngineName.Stockfish19Lite, ENGINE_PATH);
};
