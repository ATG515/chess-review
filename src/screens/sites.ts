import type { ChessAccount } from "@/core";

export type Site = ChessAccount["site"];

/** What people call each site, and a well-known name there as an example. */
export const SITES: Record<Site, { name: string; example: string }> = {
  chesscom: { name: "Chess.com", example: "MagnusCarlsen" },
  lichess: { name: "Lichess", example: "DrNykterstein" },
};

export const isSite = (value: unknown): value is Site =>
  value === "chesscom" || value === "lichess";
