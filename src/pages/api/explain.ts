import type { NextApiRequest, NextApiResponse } from "next";
import {
  isWordingRequest,
  WordingFailed,
  type WordingResponse,
  writeWording,
} from "@/lib/explain/server";

export const config = {
  api: { bodyParser: { sizeLimit: "64kb" } },
  maxDuration: 30,
};

const NOTHING: WordingResponse = { texts: {} };

/** Enough for a player, too few to use up everyone's free allowance. */
const MOST_REQUESTS = 30;
const WINDOW = 10 * 60 * 1000;
/** Only in memory, and only for the ten minutes it takes to count. */
const recent = new Map<string, number[]>();

const isTooMany = (visitor: string): boolean => {
  const now = Date.now();
  for (const [key, times] of recent) {
    if (now - times[times.length - 1] > WINDOW) recent.delete(key);
  }
  const times = (recent.get(visitor) ?? []).filter((t) => now - t < WINDOW);
  if (times.length >= MOST_REQUESTS) return true;
  recent.set(visitor, [...times, now]);
  return false;
};

const isFromThisApp = ({ headers }: NextApiRequest): boolean => {
  try {
    return new URL(headers.origin ?? "").host === headers.host;
  } catch {
    return false;
  }
};

/**
 * Words for a game's biggest mistakes, written by a free model. Without a key,
 * or once the free allowance of the day is used up, it answers with nothing
 * and the app keeps its own sentences.
 */
export default async function handler(
  request: NextApiRequest,
  response: NextApiResponse<WordingResponse>
) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json(NOTHING);
  }
  if (!isFromThisApp(request)) return response.status(403).json(NOTHING);
  if (!isWordingRequest(request.body))
    return response.status(400).json(NOTHING);

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_AI_TOKEN?.trim();
  if (!accountId || !token) return response.status(200).json(NOTHING);

  const visitor = String(request.headers["x-real-ip"] ?? "unknown");
  if (isTooMany(visitor)) return response.status(429).json(NOTHING);

  try {
    const texts = await writeWording(request.body, { accountId, token });
    const { length: written } = Object.keys(texts);
    console.info(`Wording: kept ${written} of ${request.body.items.length}`);
    return response.status(200).json({ texts });
  } catch (error) {
    const why = error instanceof WordingFailed ? error.message : "no answer";
    console.warn(`Wording: ${why}`);
    return response.status(200).json(NOTHING);
  }
}
