import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type AboutGame,
  type GameSummary,
  type GameToExplain,
  loadWording,
  STORY_KEY,
} from "@/lib/explain";
import { addWording, type MoveComment, type Questions } from "./commentary";
import type { WorkerReply, WorkerRequest } from "./commentary.worker";

export type Ask = <K extends keyof Questions>(
  kind: K,
  ask: Questions[K]["ask"]
) => Promise<Questions[K]["answer"]>;

/** How long the AI may take to replace the summary someone is reading. */
const STORY_PATIENCE = 12_000;

interface Waiting {
  request: WorkerRequest;
  resolve: (answer: unknown) => void;
}

/**
 * The words about each move, written in a worker. Working out one move can take
 * longer than a frame, which would make the pieces stutter while stepping.
 */
export function useCommentary(
  game: GameToExplain | undefined,
  about: AboutGame
) {
  const [comments, setComments] = useState<Record<number, MoveComment>>({});
  const worker = useRef<Worker>(undefined);
  const waiting = useRef(new Map<number, Waiting>());
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [story, setStory] = useState<string>();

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
    const openedAt = performance.now();
    void loadWording(game, about, stopped.signal).then((written) => {
      if (stopped.signal.aborted) return;
      setTexts(written);
      // Later than this, someone may be in the middle of the app's own words.
      const isInTime = performance.now() - openedAt < STORY_PATIENCE;
      if (isInTime) setStory(written[STORY_KEY]);
    });
    return () => stopped.abort();
  }, [game, about]);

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
  const own = useAnswer(ask, "summary", game && about);
  const summary: GameSummary | undefined = useMemo(
    () => own && { ...own, story: story ?? own.story },
    [own, story]
  );
  const moments = useAnswer(ask, "moments", game && about);
  return { comments: worded, summary, moments, ask };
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
