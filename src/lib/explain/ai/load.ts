import type { AboutGame } from "../summary";
import type { GameToExplain } from "../types";
import { toWordingRequest, type WordingResponse } from "./request";

const ADDRESS = "/api/explain";
/** Goes up when the wording changes enough to write old games again. */
const VERSION = 3;
const STORAGE_KEY = "chess-review:wording";
const MAX_GAMES = 100;

interface Saved {
  version: number;
  /** Oldest first. */
  games: [gameId: string, texts: Record<string, string>][];
}

const readSaved = (storage: Storage): Saved["games"] => {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) ?? "") as Saved;
    return saved.version === VERSION ? saved.games : [];
  } catch {
    return [];
  }
};

const save = (storage: Storage, id: string, texts: Record<string, string>) => {
  const others = readSaved(storage).filter(([known]) => known !== id);
  const games = [...others, [id, texts]].slice(-MAX_GAMES);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, games }));
  } catch {
    // No room left. It is written again next time.
  }
};

/**
 * The model's words for a game and its biggest moments, by `wordingKey`. Asks once
 * for each game and remembers the answer. Empty when there is nothing to ask
 * or no answer, and then the app's own sentences stay.
 */
export const loadWording = async (
  game: GameToExplain,
  about: AboutGame,
  signal?: AbortSignal,
  storage: Storage = window.localStorage,
  send: typeof fetch = fetch
): Promise<Record<string, string>> => {
  const { gameId } = game.analysis;
  const known = readSaved(storage).find(([id]) => id === gameId);
  if (known) return known[1];

  const request = toWordingRequest(game, about);
  if (!request) return {};
  try {
    const response = await send(ADDRESS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    });
    if (!response.ok) return {};
    const { texts } = (await response.json()) as WordingResponse;
    if (Object.keys(texts).length) save(storage, gameId, texts);
    return texts;
  } catch {
    return {};
  }
};
