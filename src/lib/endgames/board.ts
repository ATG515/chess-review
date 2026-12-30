import { Chess } from "chess.js";
import type { Side } from "@/core";

/** The board without the move counters, which is how notes are found. */
export const boardKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

export const colorOf = (side: Side) => (side === "white" ? "w" : "b");

/** What the side has left. */
export const piecesOf = (chess: Chess, color: "w" | "b") =>
  chess
    .board()
    .flat()
    .filter((piece) => piece !== null)
    .filter((piece) => piece.color === color);
