import type { GameRecord } from "@/core";
import { type GameToExplain, reviewStage } from "@/lib/explain";
import { getStages, type Stage } from "@/lib/stats";
import type { GameStage } from "@/ui";
import { moveNumber } from "./describe";

const STAGES: { id: Stage; title: string; missing: string }[] = [
  { id: "opening", title: "Opening", missing: "" },
  {
    id: "middlegame",
    title: "Middlegame",
    missing: "There was no middlegame.",
  },
  {
    id: "endgame",
    title: "Endgame",
    missing: "The game was over before the endgame.",
  },
];

/** The game's three stages, split where Home splits them. */
export function stagesOf(
  game: GameRecord,
  toExplain: GameToExplain
): (Omit<GameStage, "onOpen"> & { goTo?: number })[] {
  if (!toExplain.uciMoves.length) return [];
  const stages = getStages(toExplain.fens);
  // A new queen can bring the pieces back up. It is still the endgame.
  const endgame = stages.indexOf("endgame");
  const inStage = stages.map((stage, i) =>
    endgame !== -1 && i >= endgame ? "endgame" : stage
  );
  return STAGES.map(({ id, title, missing }) => {
    const first = inStage.indexOf(id) + 1;
    if (!first) return { id, title, text: missing };
    const last = inStage.lastIndexOf(id) + 1;
    const { verdict, text, worstPly } = reviewStage(toExplain, first, last);
    const [from, to] = [first, last].map((ply) => moveNumber(game, ply).number);
    return {
      id,
      title,
      name: id === "opening" ? game.opening?.name : undefined,
      moves: from === to ? `Move ${from}` : `Moves ${from}–${to}`,
      verdict,
      text,
      goTo: worstPly ?? first,
    };
  });
}
