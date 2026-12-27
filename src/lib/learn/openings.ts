import type { Side } from "@/core";
import { COURSES } from "./courses";
import sources from "./sources.json";
import type {
  OpeningCourse,
  OpeningId,
  OpeningLesson,
  OpeningLines,
  Source,
} from "./types";

export interface OpeningSummary {
  id: OpeningId;
  name: string;
  side: Side;
}

/** The openings to learn, most played first for each side. */
export const OPENINGS: OpeningSummary[] = [
  { id: "london", name: "London System", side: "white" },
  { id: "italian", name: "Italian Game", side: "white" },
  { id: "queens-gambit", name: "Queen's Gambit", side: "white" },
  { id: "ruy-lopez", name: "Ruy Lopez", side: "white" },
  { id: "scotch", name: "Scotch Game", side: "white" },
  { id: "english", name: "English Opening", side: "white" },
  { id: "vienna", name: "Vienna Game", side: "white" },
  { id: "kings-gambit", name: "King's Gambit", side: "white" },
  {
    id: "nimzowitsch-larsen",
    name: "Nimzowitsch-Larsen Attack",
    side: "white",
  },
  { id: "kings-indian-attack", name: "King's Indian Attack", side: "white" },
  { id: "open-game", name: "1...e5", side: "black" },
  { id: "sicilian", name: "Sicilian Defence", side: "black" },
  { id: "scandinavian", name: "Scandinavian Defence", side: "black" },
  { id: "caro-kann", name: "Caro-Kann Defence", side: "black" },
  { id: "french", name: "French Defence", side: "black" },
  { id: "pirc-modern", name: "Pirc and Modern Defence", side: "black" },
  { id: "kings-indian", name: "King's Indian Defence", side: "black" },
  {
    id: "queens-gambit-accepted",
    name: "Queen's Gambit Accepted",
    side: "black",
  },
  {
    id: "queens-gambit-declined",
    name: "Queen's Gambit Declined",
    side: "black",
  },
  { id: "slav", name: "Slav Defence", side: "black" },
];

/** What to know about an opening. Loaded only when it is needed. */
export async function loadOpeningLesson(id: OpeningId): Promise<OpeningLesson> {
  const file = await import(`./lessons/${id}.json`);
  return file.default as OpeningLesson;
}

/**
 * What the Learn Openings screens say: the reading steps, and a reason for
 * every move of every line. Undefined while it isn't written yet.
 */
export async function loadOpeningCourse(
  id: OpeningId
): Promise<OpeningCourse | undefined> {
  if (!COURSES.some((course) => course.id === id)) return undefined;
  const file = await import(`./courses/${id}.json`);
  return file.default as OpeningCourse;
}

/** What people play in an opening. About 100 KB, loaded when it is needed. */
export async function loadOpeningLines(id: OpeningId): Promise<OpeningLines> {
  const file = await import(`./lines/${id}.json`);
  return file.default as OpeningLines;
}

/** The book or article behind a citation. */
export function getSource(id: string): Source {
  const source = (sources as Record<string, Source>)[id];
  if (!source) throw new Error(`Unknown source: ${id}`);
  return source;
}
