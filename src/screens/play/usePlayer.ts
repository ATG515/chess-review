import type { TimeClass } from "@/core";
import { useCurrentAccount } from "../game-checks";

export interface Player {
  name?: string;
  rating?: number;
}

/** Slow games first: most games against the computer have no clock. */
const NEAREST: TimeClass[] = ["rapid", "blitz", "daily", "bullet", "classical"];

/** The current chess account's name and rating, once they have been read. */
export function usePlayer(): Player {
  const { account } = useCurrentAccount();
  const ratings = account?.profile?.ratings;
  const best = NEAREST.find((timeClass) => ratings?.[timeClass]);
  return {
    name: account?.username,
    rating: best && ratings?.[best]?.rating,
  };
}
