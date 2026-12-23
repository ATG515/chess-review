import type { GameId } from "@/core";

/** Every address in the app. Link with these, never with a typed address. */
export const routes = {
  home: "/",
  games: "/games",
  game: (id: GameId) => `/games/${encodeURIComponent(id)}`,
  openings: "/openings",
  play: "/play",
  practice: "/practice",
  settings: "/settings",
  login: "/login",
  loading: "/loading",
  privacy: "/privacy",
} as const;
