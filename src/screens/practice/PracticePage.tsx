import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { routes } from "@/config/routes";
import { progress } from "@/lib/progress";
import { getHomeStats, type MoveToPractise } from "@/lib/stats";
import { EmptyState } from "@/ui";
import { gameChecks, useCurrentAccount } from "../game-checks";
import { useSavedGames } from "../saved-games";
import { type PracticeMove, toPracticeMove } from "./practiceMove";
import { PracticeScreen } from "./PracticeScreen";

/** The moves that Home offers, in the same order. */
export function PracticePage() {
  const router = useRouter();
  const { ready, account } = useCurrentAccount();
  const saved = useSavedGames(account);
  // Kept from the first look. More games may be checked meanwhile, and the
  // moves must not change under the player's hands.
  const [moves, setMoves] = useState<PracticeMove[]>();
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void router.replace(routes.login);
    // Only when that becomes known. The router is a new object on each page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
  useEffect(() => {
    if (account) gameChecks.start(account);
  }, [account]);

  const isEmpty = !moves?.length;
  useEffect(() => {
    if (!saved || !isEmpty) return;
    let isGone = false;
    const stats = getHomeStats(saved.games, saved.measures);
    const wanted = stats.status === "ready" ? stats.movesToPractise : [];
    void readMoves(wanted).then((found) => {
      if (!isGone) setMoves(found);
    });
    return () => {
      isGone = true;
    };
  }, [saved, isEmpty]);

  if (!router.isReady || !moves) {
    return <div role="region" aria-busy aria-label="Loading your moves" />;
  }
  if (!moves.length) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          icon="target"
          title="Nothing to practise"
          accent="yet."
          body="Moves show up here when a winning game slips away."
          action={{ label: "Back to Home", href: routes.home }}
        />
      </div>
    );
  }
  const wanted = Number(router.query.move) - 1;
  return <PracticeScreen moves={moves} startAt={moves[wanted] ? wanted : 0} />;
}

const readMoves = async (moves: MoveToPractise[]): Promise<PracticeMove[]> => {
  const found = await Promise.all(
    moves.map(async (move) => {
      try {
        const analysis = await progress.getAnalysis(move.game.id, "quick");
        return (analysis && toPracticeMove(move, analysis)) ?? [];
      } catch (error) {
        console.error(error);
        return [];
      }
    })
  );
  return found.flat();
};
