import { useCallback, useEffect, useRef, useState } from "react";
import type { GameAnalysis, GameId, GameRecord, MoveQuality } from "@/core";
import { analyseGame, analyseMove } from "@/lib/engine/analyseGame";
import { relabel } from "@/lib/engine/relabel";
import { isMobileDevice } from "@/lib/engine/shared";
import { createStockfish } from "@/lib/engine/stockfish";
import type { UciEngine } from "@/lib/engine/uciEngine";
import { progress } from "@/lib/progress";
import type { PositionEval } from "@/types/eval";
import { gameChecks } from "../game-checks";

export type Review =
  | { phase: "opening" }
  | { phase: "missing" }
  | {
      phase: "analysing" | "stopped";
      game: GameRecord;
      /** Moves looked at so far. */
      done: number;
      /** From the quick check, so the move list isn't bare while waiting. */
      early?: MoveQuality[];
    }
  | { phase: "ready"; game: GameRecord; analysis: GameAnalysis };

/** If no position finishes for this long, the engine has stopped. */
const STALLED_AFTER = 45_000;
/** At most ten updates a second, so the page stays smooth. */
const UPDATE_EVERY = 100;

/** One core stays free for the page. */
const countWorkers = () =>
  Math.max(
    1,
    Math.min((navigator.hardwareConcurrency ?? 2) - 1, isMobileDevice() ? 2 : 6)
  );

/**
 * Games that were analysed before 23 December 2026 can list the same first move
 * twice. The first of the two is the newer one.
 */
const withoutRepeats = (analysis: GameAnalysis): GameAnalysis => ({
  ...analysis,
  positions: analysis.positions.map(({ lines }) => ({
    lines: lines.filter(
      ({ moves }, i) => lines.findIndex((l) => l.moves[0] === moves[0]) === i
    ),
  })),
});

/**
 * Opens a game and its full analysis. A game that hasn't been fully analysed
 * is analysed now, in web workers, and saved.
 */
export function useGameAnalysis(id: GameId | undefined) {
  const [review, setReview] = useState<Review>({ phase: "opening" });
  const [attempt, setAttempt] = useState(0);
  // Kept between attempts, so "Carry on" doesn't start over.
  const finished = useRef<{ id: GameId; positions: Map<string, PositionEval> }>(
    undefined
  );

  useEffect(() => {
    if (!id) return;
    let closed = false;
    let engine: UciEngine | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    // The player waits for this game, so the others wait for it too.
    let letOthersGoOn: (() => void) | undefined;

    const run = async () => {
      setReview({ phase: "opening" });
      const game = await progress.getGame(id);
      if (closed) return;
      if (!game) return setReview({ phase: "missing" });

      const saved = await progress.getAnalysis(id, "standard");
      if (closed) return;
      if (saved) {
        const analysis = relabel(game, withoutRepeats(saved));
        return setReview({ phase: "ready", game, analysis });
      }

      const quick = await progress.getAnalysis(id, "quick");
      const early =
        quick && relabel(game, quick).moves.map(({ quality }) => quality);
      if (closed) return;
      if (finished.current?.id !== id) {
        finished.current = { id, positions: new Map() };
      }
      const { positions } = finished.current;
      let done = positions.size;
      let updatedAt = 0;
      const report = (phase: "analysing" | "stopped") =>
        setReview({ phase, game, done, early });
      report("analysing");
      letOthersGoOn = gameChecks.makeWay();

      const stop = () => {
        if (closed) return;
        closed = true;
        engine?.shutdown();
        letOthersGoOn?.();
        report("stopped");
      };
      const watch = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(stop, STALLED_AFTER);
      };
      watch();

      try {
        engine = await createStockfish();
        if (closed) return engine.shutdown();
        const analysis = await analyseGame(engine, game, {
          preset: "standard",
          workersNb: countWorkers(),
          finished: positions,
          onPosition: (count, total) => {
            if (closed) return;
            watch();
            done = Math.max(done, count);
            const now = performance.now();
            const isLast = count === total;
            if (!isLast && now - updatedAt < UPDATE_EVERY) return;
            updatedAt = now;
            report("analysing");
          },
        });
        clearTimeout(watchdog);
        engine.shutdown();
        // Shown even if saving fails: it can be worked out again.
        await progress.saveAnalysis(analysis).catch(() => {});
        if (closed) return;
        setReview({ phase: "ready", game, analysis });
      } catch {
        stop();
      } finally {
        clearTimeout(watchdog);
        letOthersGoOn();
      }
    };
    void run();

    return () => {
      closed = true;
      clearTimeout(watchdog);
      engine?.shutdown();
      letOthersGoOn?.();
    };
  }, [id, attempt]);

  const carryOn = useCallback(() => setAttempt((n) => n + 1), []);
  return { review, carryOn };
}

/**
 * Judges moves tried on the board, one after the other. Starts the engine on
 * the first one.
 */
export function useMoveJudge() {
  const engine = useRef<Promise<UciEngine>>(undefined);
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const finished = useRef(new Map<string, PositionEval>());

  const stop = useCallback(() => {
    void engine.current?.then((running) => running.shutdown()).catch(() => {});
    engine.current = undefined;
    last.current = Promise.resolve();
  }, []);
  useEffect(() => stop, [stop]);

  /** Start it early, while the player is still thinking. */
  const warmUp = useCallback(() => {
    engine.current ??= createStockfish();
    return engine.current;
  }, []);

  /** Undefined when nobody is waiting for it by the time its turn comes. */
  const judge = useCallback(
    (fen: string, uciMove: string, isWanted: () => boolean) => {
      const turn = last.current.then(async () =>
        isWanted()
          ? analyseMove(await warmUp(), fen, uciMove, finished.current)
          : undefined
      );
      // The next move gets a fresh engine.
      last.current = turn.catch(stop);
      return turn;
    },
    [warmUp, stop]
  );
  return { warmUp, judge };
}

export type Judge = ReturnType<typeof useMoveJudge>["judge"];
