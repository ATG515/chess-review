import { useCallback, useEffect, useRef, useState } from "react";
import type { GameToExplain } from "@/lib/explain";
import type { MoveComment, Questions } from "./commentary";
import type { WorkerReply, WorkerRequest } from "./commentary.worker";

export type Ask = <K extends keyof Questions>(
  kind: K,
  ask: Questions[K]["ask"]
) => Promise<Questions[K]["answer"]>;

/**
 * The words about each move, written in a worker. Working out one move can take
 * longer than a frame, which would make the pieces stutter while stepping.
 */
export function useCommentary(
  game: GameToExplain | undefined,
  startAt: number
) {
  const [comments, setComments] = useState<Record<number, MoveComment>>({});
  const worker = useRef<Worker>(undefined);
  const waiting = useRef(new Map<number, (answer: unknown) => void>());
  const first = useRef(startAt);

  useEffect(() => {
    if (!game) return;
    const started = new Worker(
      new URL("./commentary.worker.ts", import.meta.url)
    );
    const questions = waiting.current;
    worker.current = started;
    started.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (data.type === "comments") {
        setComments((known) => ({
          ...known,
          ...Object.fromEntries(data.comments),
        }));
      } else {
        questions.get(data.id)?.(data.answer);
        questions.delete(data.id);
      }
    };
    started.postMessage({
      type: "game",
      game,
      startAt: first.current,
    } satisfies WorkerRequest);
    return () => {
      started.terminate();
      questions.clear();
      worker.current = undefined;
    };
  }, [game]);

  const lastId = useRef(0);
  const ask = useCallback<Ask>(
    (kind, question) =>
      new Promise((resolve, reject) => {
        if (!worker.current) return reject(new Error("No game yet"));
        const id = ++lastId.current;
        waiting.current.set(id, resolve as (answer: unknown) => void);
        worker.current.postMessage({
          type: "ask",
          id,
          kind,
          ask: question,
        } satisfies WorkerRequest);
      }),
    []
  );

  return { comments, ask };
}

/** Asks when `question` changes. Undefined until the answer is there. */
export function useAnswer<K extends keyof Questions>(
  ask: Ask,
  kind: K,
  question: Questions[K]["ask"] | undefined
): Questions[K]["answer"] | undefined {
  const key = question && JSON.stringify(question);
  const [answer, setAnswer] = useState<{
    key: string;
    value: Questions[K]["answer"];
  }>();
  useEffect(() => {
    if (!key) return;
    let current = true;
    ask(kind, JSON.parse(key) as Questions[K]["ask"]).then(
      (value) => current && setAnswer({ key, value }),
      () => {}
    );
    return () => {
      current = false;
    };
  }, [ask, kind, key]);
  return answer && answer.key === key ? answer.value : undefined;
}
