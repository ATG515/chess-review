import { useEffect, useState } from "react";
import type { TimeClass } from "@/core";
import { progress } from "@/lib/progress";

export interface Player {
  name?: string;
  rating?: number;
}

/** Slow games first: most games against the computer have no clock. */
const NEAREST: TimeClass[] = ["rapid", "blitz", "daily", "bullet", "classical"];

/** The linked chess account's name and rating, once they have been read. */
export function usePlayer(): Player {
  const [player, setPlayer] = useState<Player>({});
  useEffect(() => {
    let left = false;
    progress
      .listChessAccounts()
      .then(([account]) => {
        if (left || !account) return;
        const ratings = account.profile?.ratings;
        const best = NEAREST.find((timeClass) => ratings?.[timeClass]);
        setPlayer({
          name: account.username,
          rating: best && ratings?.[best]?.rating,
        });
      })
      .catch(console.error);
    return () => {
      left = true;
    };
  }, []);
  return player;
}
