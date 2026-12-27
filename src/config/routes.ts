import type { GameId } from "@/core";

/** Every address in the app. Link with these, never with a typed address. */
export const routes = {
  /** What new visitors see. People who already use the app go on to Home. */
  landing: "/",
  home: "/home",
  games: "/games",
  /**
   * `ply` opens the game at a move, counted from 1. With `habit`, the way back
   * leads to that habit's list.
   */
  game: (id: GameId, ply?: number, habit?: string) =>
    `/games/${encodeURIComponent(id)}${ply ? `?move=${ply}` : ""}${
      ply && habit ? `&habit=${habit}` : ""
    }`,
  openings: "/openings",
  opening: (id: string) => `/openings/${id}`,
  /** The opening's lines from memory, in a mixed order. */
  openingPractice: (id: string) => `/openings/${id}/practice`,
  play: "/play",
  /** "opening", "middlegame" or "endgame", up close. */
  stage: (stage: string) => `/home/${stage}`,
  /** Every move behind one card of "What costs you games". */
  habit: (kind: string) => `/home/habits/${kind}`,
  practiceHabit: (kind: string) => `/practice?habit=${kind}`,
  /** The moves Home offers, or a set of moves from one stage. */
  practice: "/practice",
  practiceSet: (
    stage: string,
    set: { group?: string; filter?: string; task?: string }
  ) =>
    `/practice?${new URLSearchParams(
      Object.entries({ stage, ...set }).filter(([, value]) => value)
    )}`,
  settings: "/settings",
  login: "/login",
  /** For someone who already has an account in the app. */
  addAccount: "/login?from=add",
  privacy: "/privacy",
} as const;
