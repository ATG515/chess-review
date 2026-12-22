import { useCallback, useEffect, useRef, useState } from "react";
import { createStockfish } from "@/lib/engine/stockfish";
import type { UciEngine } from "@/lib/engine/uciEngine";
import { progress } from "@/lib/progress";
import { type BoardMove, showToast } from "@/ui";
import {
  type Answer,
  bestAnswer,
  judge,
  type PracticeMove,
  toUci,
} from "./practiceMove";

/** Where the player is with one move. */
export type Attempt = { wrongTries: number } & (
  | { phase: "ask"; hint?: boolean }
  | { phase: "thinking"; uci: string }
  | { phase: "wrong" | "found" | "shown"; answer: Answer }
  | { phase: "skipped" }
);

export const isOver = ({ phase }: Attempt) =>
  phase === "found" || phase === "shown" || phase === "skipped";

const START: Attempt = { phase: "ask", wrongTries: 0 };

export function usePractice(moves: PracticeMove[], startAt: number) {
  const [attempts, setAttempts] = useState<Attempt[]>(() =>
    moves.map(() => START)
  );
  const [index, setIndex] = useState(startAt);
  const [isDone, setDone] = useState(false);
  const getEngine = useEngine();
  // Counts up when the player moves on, so a late answer is dropped.
  const turn = useRef(0);

  const move = moves[index];
  const attempt = attempts[index];

  const set = (next: Attempt, at = index) =>
    setAttempts((known) => known.map((a, i) => (i === at ? next : a)));

  const tryMove = async (tried: BoardMove) => {
    if (attempt.phase !== "ask") return;
    const uci = toUci(tried);
    const number = ++turn.current;
    const isLate = () => number !== turn.current;
    set({ phase: "thinking", uci, wrongTries: attempt.wrongTries });
    try {
      const answer = await judge(move, uci, getEngine);
      if (isLate()) return;
      const wrongTries = attempt.wrongTries + (answer.found ? 0 : 1);
      set({ phase: answer.found ? "found" : "wrong", answer, wrongTries });
      save(move, wrongTries, answer.found);
    } catch (error) {
      console.error(error);
      if (isLate()) return;
      set(attempt);
      showToast({
        message: "That move couldn’t be checked. Try it again",
        tone: "error",
      });
    }
  };

  const goTo = (next: number) => {
    turn.current++;
    const { phase, wrongTries } = attempts[index];
    // Leaving in the middle of a try puts that move back to its question.
    if (phase === "thinking" || phase === "wrong") {
      set({ phase: "ask", wrongTries });
    }
    // A move that was skipped or shown can be tried after all.
    const target = attempts[next];
    if (target.phase === "skipped" || target.phase === "shown") {
      set({ phase: "ask", wrongTries: target.wrongTries }, next);
    }
    setIndex(next);
  };

  const nextOpen = (from: Attempt[]) =>
    moves
      .map((_, i) => (index + 1 + i) % moves.length)
      .find((i) => i !== index && !isOver(from[i]));

  const next = () => {
    const open = nextOpen(attempts);
    if (open === undefined) setDone(true);
    else goTo(open);
  };

  return {
    move,
    index,
    attempt,
    attempts,
    isDone,
    isLast: nextOpen(attempts) === undefined,
    tryMove,
    goTo,
    next,
    showHint: () =>
      set({ phase: "ask", hint: true, wrongTries: attempt.wrongTries }),
    tryAgain: () => set({ phase: "ask", wrongTries: attempt.wrongTries }),
    show: () => {
      turn.current++;
      set({
        phase: "shown",
        answer: bestAnswer(move, false),
        wrongTries: attempt.wrongTries,
      });
    },
    skip: () => {
      turn.current++;
      const skipped = attempts.map((known, i) =>
        i === index
          ? ({ phase: "skipped", wrongTries: known.wrongTries } as const)
          : known
      );
      setAttempts(skipped);
      const open = nextOpen(skipped);
      if (open === undefined) setDone(true);
      else setIndex(open);
    },
    restart: () => {
      setAttempts(moves.map(() => START));
      setIndex(0);
      setDone(false);
    },
  };
}

const save = (
  { game, ply }: PracticeMove,
  wrongTries: number,
  found: boolean
) => {
  const now = new Date().toISOString();
  const write = async () => {
    const earlier = (await progress.listPractice()).find(
      (result) => result.gameId === game.id && result.ply === ply
    );
    const solvedAt = earlier?.solvedAt ?? (found ? now : undefined);
    await progress.savePractice({
      gameId: game.id,
      ply,
      wrongTries,
      lastTriedAt: now,
      ...(solvedAt ? { solvedAt } : {}),
    });
  };
  // Practice goes on without it. Nothing on this screen reads it back.
  write().catch(console.error);
};

/** Starts the engine early, so the first try is answered as fast as the rest. */
function useEngine() {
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
