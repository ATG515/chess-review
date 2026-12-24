import { EngineWorker } from "@/types/engine";
import { isIosDevice, isMobileDevice } from "./shared";

export const getEngineWorker = (enginePath: string): EngineWorker => {
  const worker = new window.Worker(enginePath);

  const engineWorker: EngineWorker = {
    isReady: false,
    uci: (command: string) => worker.postMessage(command),
    listen: () => null,
    terminate: () => worker.terminate(),
  };

  worker.onmessage = (event) => {
    engineWorker.listen(event.data);
  };

  return engineWorker;
};

const isSearch = (command: string) => command.startsWith("go ");

/**
 * Sends the commands and resolves with every answer up to the final message.
 * With several searches, each starts when the one before it is done.
 */
export const sendCommandsToWorker = (
  worker: EngineWorker,
  commands: string[],
  finalMessage: string,
  onNewMessage?: (messages: string[]) => void
): Promise<string[]> => {
  return new Promise((resolve) => {
    const messages: string[] = [];
    const waiting = [...commands];

    const sendNext = () => {
      while (waiting.length) {
        const command = waiting.shift()!;
        worker.uci(command);
        if (isSearch(command)) return;
      }
    };

    worker.listen = (data) => {
      messages.push(data);
      onNewMessage?.(messages);

      if (!data.startsWith(finalMessage)) return;
      if (waiting.length) sendNext();
      else {
        worker.listen = () => null;
        resolve(messages);
      }
    };

    sendNext();
  });
};

/** The answers to each search on its own. Every search ends with a best move. */
export const splitSearches = (messages: string[]): string[][] => {
  const searches: string[][] = [[]];
  for (const message of messages) {
    searches.at(-1)!.push(message);
    if (message.startsWith("bestmove")) searches.push([]);
  }
  return searches.slice(0, -1);
};

export const getRecommendedWorkersNb = (): number => {
  const maxWorkersNbFromThreads = Math.max(
    1,
    Math.round(navigator.hardwareConcurrency - 4),
    Math.floor((navigator.hardwareConcurrency * 2) / 3)
  );

  const maxWorkersNbFromMemory =
    "deviceMemory" in navigator && typeof navigator.deviceMemory === "number"
      ? Math.max(1, Math.round(navigator.deviceMemory))
      : 4;

  const maxWorkersNbFromDevice = isIosDevice() ? 2 : isMobileDevice() ? 4 : 8;

  return Math.min(
    maxWorkersNbFromThreads,
    maxWorkersNbFromMemory,
    maxWorkersNbFromDevice
  );
};
