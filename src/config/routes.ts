import type { GameId } from "@/core";

/** Every address in the app. Link with these, never with a typed address. */
export const routes = {
  /** What new visitors see. People who already use the app go on to Home. */
  landing: "/",
  home: "/home",
  games: "/games",
  /** `ply` opens the game at a move, counted from 1. */
  game: (id: GameId, ply?: number) =>
    `/games/${encodeURIComponent(id)}${ply ? `?move=${ply}` : ""}`,
  openings: "/openings",
  play: "/play",
  practice: "/practice",
  settings: "/settings",
  login: "/login",
  loading: "/loading",
  privacy: "/privacy",
} as const;
