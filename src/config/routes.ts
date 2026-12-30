import type { GameId } from "@/core";

const at = (moves?: string) =>
  moves ? `?at=${encodeURIComponent(moves)}` : "";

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
  /** One opening: how much of it is learnt, and what comes next. */
  opening: (id: string) => `/openings/${id}`,
  openingReading: (id: string) => `/openings/${id}/read`,
  /**
   * Starts the next line from its first move. With `moves`, it opens at that
   * position. They come after the opening's own: "Bc5 c3".
   */
  openingBoard: (id: string, moves?: string) =>
    `/openings/${id}/learn${at(moves)}`,
  openingMap: (id: string, moves?: string) => `/openings/${id}/map${at(moves)}`,
  /** The opening's lines from memory, in a mixed order. */
  openingPractice: (id: string) => `/openings/${id}/practice`,
  /** With a type, its endgames are open. */
  endgames: "/endgames",
  endgameType: (type: string) => `/endgames?type=${type}`,
  /** One endgame: what to reach, and whether to learn it or be tested. */
  endgame: (id: string) => `/endgames/${id}`,
  /** With moves, in engine notation, it starts after those. */
  learnEndgame: (id: string, moves: string[] = []) =>
    `/endgames/${id}/learn${moves.length ? `?moves=${moves.join(".")}` : ""}`,
  testEndgame: (id: string) => `/endgames/${id}/test`,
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
