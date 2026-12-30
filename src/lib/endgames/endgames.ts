import sources from "./sources.json";
import type { EndgamePosition, EndgameSource, EndgameTypeId } from "./types";

/** Every position of one type, in the order of the list. */
export async function loadEndgames(
  type: EndgameTypeId
): Promise<EndgamePosition[]> {
  const file = await import(`./positions/${type}.json`);
  return file.default as EndgamePosition[];
}

/** The book or article behind a citation. */
export function getEndgameSource(id: string): EndgameSource {
  const source = (sources as Record<string, EndgameSource>)[id];
  if (!source) throw new Error(`Unknown source: ${id}`);
  return source;
}
