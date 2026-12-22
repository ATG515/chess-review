import { isWasmSupported } from "@/lib/engine/shared";
import { createStockfish } from "@/lib/engine/stockfish";
import { UciEngine } from "@/lib/engine/uciEngine";
import { useEffect, useState } from "react";

export const useEngine = () => {
  const [engine, setEngine] = useState<UciEngine | null>(null);

  useEffect(() => {
    if (!isWasmSupported()) return;

    let isMounted = true;
    let created: UciEngine | undefined;

    createStockfish()
      .then((newEngine) => {
        if (!isMounted) {
          newEngine.shutdown();
          return;
        }
        created = newEngine;
        setEngine(newEngine);
      })
      .catch(console.error);

    return () => {
      isMounted = false;
      created?.shutdown();
    };
  }, []);

  return engine;
};
