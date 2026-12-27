import { Chess } from "chess.js";
import { useEffect, useReducer, useRef } from "react";
import { type BoardMove, showToast } from "@/ui";
import { toUci } from "../practice/practiceMove";
import { useEngine } from "../useEngine";
import { judge } from "./judge";
import { type Course, movesBefore, type PracticeLine, sideOf } from "./lines";
import {
  type LineResult,
  practiceReducer,
  startPractice,
  wanted,
} from "./practice";

/** Long enough to see your own move land before the opponent answers. */
const ANSWER_AFTER = 700;

export const boardAt = (moves: string[]) => {
  const chess = new Chess();
  let last;
  for (const san of moves) last = chess.move(san);
  return {
    fen: chess.fen(),
    lastMove: last && { from: last.from, to: last.to },
  };
};

export function useOpeningPractice(
  course: Course,
  lines: PracticeLine[],
  onLineEnd: (result: LineResult) => void
) {
  const [state, send] = useReducer(practiceReducer, lines, startPractice);
  const getEngine = useEngine();
  // Counts up when the player moves on, so a late answer is dropped.
  const turn = useRef(0);
  const { index, step, phase, results } = state;
  const line = state.lines[index];

  useEffect(() => {
    if (phase.name !== "reply") return;
    const timer = setTimeout(() => send({ type: "replied" }), ANSWER_AFTER);
    return () => clearTimeout(timer);
  }, [phase.name, index, step]);

  const saveEnd = useRef(onLineEnd);
  useEffect(() => {
    saveEnd.current = onLineEnd;
  });
  const ended = results.length;
  const saved = useRef(0);
  useEffect(() => {
    // Development runs effects twice. A line must be saved once.
    if (saved.current >= ended) return;
    saved.current = ended;
    saveEnd.current(results[ended - 1]);
  }, [ended, results]);

  const tryMove = async (moved: BoardMove) => {
    const answer = wanted(state);
    if (phase.name !== "ask" || !answer) return;
    const before = movesBefore(course, line, step);
    const { fen } = boardAt(before);
    const uci = toUci(moved);
    const chess = new Chess(fen);
    const { san } = chess.move(uci);
    if (san === answer.san) return send({ type: "right" });

    const number = ++turn.current;
    const isLate = () => number !== turn.current;
    send({ type: "thinking", uci, fen: chess.fen() });
    try {
      const known = line.path[step - 1].next ?? [];
      const tried = await judge(
        { fen, uci, side: sideOf(course) },
        known,
        getEngine
      );
      if (!isLate()) send({ type: "tried", tried });
    } catch (error) {
      console.error(error);
      if (isLate()) return;
      send({ type: "failed" });
      showToast({
        message: "That move couldn’t be checked. Try it again",
        tone: "error",
      });
    }
  };

  const go = (type: "hint" | "show" | "again" | "next" | "stop" | "right") => {
    turn.current++;
    send({ type });
  };

  return { state, line, tryMove, go };
}
