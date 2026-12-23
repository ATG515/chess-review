import { Chess } from "chess.js";
import type { GameRecord } from "@/core";
import type { MoveInGame } from "@/lib/stats";
import type { MoveCardProps, Square } from "@/ui";

/** The better move, if one is known and fits the board. */
export const readBetterMove = ({
  fen,
  bestMove,
}: MoveInGame): MoveCardProps["better"] => {
  if (!bestMove) return undefined;
  try {
    const { san, from, to } = new Chess(fen).move(bestMove);
    return { move: san, from: from as Square, to: to as Square };
  } catch {
    return undefined;
  }
};

/** "Against Anna, move 25" */
export const readSource = ({ game, moveNumber }: MoveInGame): string =>
  `Against ${opponentOf(game).name}, move ${moveNumber}`;

export const opponentOf = (game: GameRecord) =>
  game.userSide === "black" ? game.white : game.black;
