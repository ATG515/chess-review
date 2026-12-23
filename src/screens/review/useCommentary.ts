import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type GameToExplain, loadWording } from "@/lib/explain";
import { addWording, type MoveComment, type Questions } from "./commentary";
import type { WorkerReply, WorkerRequest } from "./commentary.worker";

export type Ask = <K extends keyof Questions>(
  kind: K,
  ask: Questions[K]["ask"]
) => Promise<Questions[K]["answer"]>;

interface Waiting {
  request: WorkerRequest;
  resolve: (answer: unknown) => void;
}

/**
 * The words about each move, written in a worker. Working out one move can take
 * longer than a frame, which would make the pieces stutter while stepping.
 */
export function useCommentary(game: GameToExplain | undefined) {
  const [comments, setComments] = useState<Record<number, MoveComment>>({});
  const worker = useRef<Worker>(undefined);
  const waiting = useRef(new Map<number, Waiting>());
  const [texts, setTexts] = useState<Record<string, string>>({});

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
        questions.get(data.id)?.resolve(data.answer);
        questions.delete(data.id);
      }
    };
    started.postMessage({
      type: "game",
      game,
    } satisfies WorkerRequest);
    // Asked before the worker was there, or of one that has stopped.
    for (const { request } of questions.values()) started.postMessage(request);
    return () => {
      started.terminate();
      worker.current = undefined;
    };
  }, [game]);

  useEffect(() => {
    if (!game) return;
    const stopped = new AbortController();
    void loadWording(game, stopped.signal).then((written) => {
      if (!stopped.signal.aborted) setTexts(written);
    });
    return () => stopped.abort();
  }, [game]);

  const lastId = useRef(0);
  const ask = useCallback<Ask>(
    (kind, question) =>
      new Promise((resolve) => {
        const id = ++lastId.current;
        const request: WorkerRequest = { type: "ask", id, kind, ask: question };
        waiting.current.set(id, {
          request,
          resolve: resolve as Waiting["resolve"],
        });
        worker.current?.postMessage(request);
      }),
    []
  );

  const worded = useMemo(() => addWording(comments, texts), [comments, texts]);
  return { comments: worded, ask };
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
    void ask(kind, JSON.parse(key) as Questions[K]["ask"]).then(
      (value) => current && setAnswer({ key, value })
    );
    return () => {
      current = false;
    };
  }, [ask, kind, key]);
  return answer && answer.key === key ? answer.value : undefined;
}
