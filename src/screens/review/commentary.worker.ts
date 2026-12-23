import type { GameToExplain } from "@/lib/explain";
import {
  ANSWERS,
  commentOnMove,
  type MoveComment,
  type Questions,
} from "./commentary";

export type WorkerRequest =
  | { type: "game"; game: GameToExplain; startAt: number }
  | {
      type: "ask";
      id: number;
      kind: keyof Questions;
      ask: Questions[keyof Questions]["ask"];
    };

export type WorkerReply =
  | { type: "comments"; comments: [ply: number, comment: MoveComment][] }
  | { type: "answer"; id: number; answer: unknown };

const reply = (message: WorkerReply) => self.postMessage(message);

/** Sent together, so the page isn't drawn again for every single move. */
const BATCH = 100;

let game: GameToExplain;

const pause = () => new Promise((resolve) => setTimeout(resolve));

async function commentOnGame(startAt: number) {
  const plies = game.analysis.moves.map(({ ply }) => ply);
  // Nearest to where the player is looking first.
  plies.sort((a, b) => Math.abs(a - startAt) - Math.abs(b - startAt));
  let batch: [number, MoveComment][] = [];
  let sentAt = 0;
  for (const ply of plies) {
    batch.push([ply, commentOnMove(game, ply)]);
    if (performance.now() - sentAt > BATCH) {
      reply({ type: "comments", comments: batch });
      batch = [];
      sentAt = performance.now();
    }
    // Lets a question in between two moves.
    await pause();
  }
  reply({ type: "comments", comments: batch });
}

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.type === "game") {
    game = data.game;
    void commentOnGame(data.startAt);
    return;
  }
  const answer = (
    ANSWERS[data.kind] as (g: GameToExplain, a: unknown) => unknown
  )(game, data.ask);
  reply({ type: "answer", id: data.id, answer });
};
