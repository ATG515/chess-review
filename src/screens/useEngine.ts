import { useCallback, useEffect, useRef } from "react";
import { createStockfish } from "@/lib/engine/stockfish";
import type { UciEngine } from "@/lib/engine/uciEngine";

/** Starts the engine early, so the first try is answered as fast as the rest. */
export function useEngine() {
  const engine = useRef<Promise<UciEngine>>(undefined);

  const getEngine = useCallback(() => {
    if (!engine.current) {
      const starting = createStockfish();
      engine.current = starting;
      // A failed start is tried again with the next move.
      starting.catch(() => {
        if (engine.current === starting) engine.current = undefined;
      });
    }
    return engine.current;
  }, []);

  useEffect(() => {
    getEngine().catch(console.error);
    return () => {
      const running = engine.current;
      engine.current = undefined;
      running?.then(
        (started) => started.shutdown(),
        () => {}
      );
    };
  }, [getEngine]);

  return getEngine;
}
