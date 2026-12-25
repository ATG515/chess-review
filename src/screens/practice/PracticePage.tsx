import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { routes } from "@/config/routes";
import type { TimeClass } from "@/core";
import { relabel } from "@/lib/engine/relabel";
import { progress } from "@/lib/progress";
import {
  getHomeStats,
  getStageDetails,
  type MoveToPractise,
  pickSet,
  type SolvedMoments,
} from "@/lib/stats";
import { EmptyState } from "@/ui";
import {
  useCountedGames,
  useCurrentAccount,
  useStartChecks,
} from "../game-checks";
import { type SavedGames, useSolved } from "../saved-games";
import { isHabit, nameMistakes } from "../habit";
import { describeSet, isStage, STAGES } from "../stage";
import { useTimeClass } from "../time-class";
import { type PracticeMove, toPracticeMove } from "./practiceMove";
import { type PracticeSet, PracticeScreen } from "./PracticeScreen";

/** The moves that Home offers, or a set from one stage or habit, in the same order. */
export function PracticePage() {
  const router = useRouter();
  const { ready, account, shown } = useCurrentAccount();
  const solved = useSolved();
  const timeClass = useTimeClass();
  const saved = useCountedGames(shown, timeClass);
  // Kept from the first look. More games may be checked meanwhile, and the
  // moves must not change under the player's hands.
  const [found, setFound] = useState<{ set: PracticeSet; key: string }>();
  // Another address is another set.
  const { asPath: key, isReady, query } = router;
  const set = found?.key === key ? found.set : undefined;
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void router.replace(routes.login);
    // Only when that becomes known. The router is a new object on each page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
  useStartChecks();

  const isEmpty = !set?.moves.length;
  useEffect(() => {
    if (!isReady || !saved || !solved || !isEmpty) return;
    if (timeClass === undefined) return;
    let isGone = false;
    const { moves: wanted, ...about } = findSet(
      saved,
      solved,
      timeClass,
      query
    );
    void readMoves(wanted, () => isGone).then((moves) => {
      if (!isGone) setFound({ key, set: { ...about, moves } });
    });
    return () => {
      isGone = true;
    };
    // The query is a new object on each page, and the key says the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, saved, solved, timeClass, isEmpty, key]);

  if (!set) {
    return <div role="region" aria-busy aria-label="Loading your moves" />;
  }
  if (!set.moves.length) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          icon="target"
          title="Nothing to practise"
          accent="yet."
          body={
            set.back.href === routes.home
              ? "Moves show up here when a winning game slips away."
              : "These moves aren’t there any more. Your newer games may have others."
          }
          action={set.back}
        />
      </div>
    );
  }
  const wanted = Number(query.move) - 1;
  return (
    <PracticeScreen
      key={key}
      set={set}
      startAt={set.moves[wanted] ? wanted : 0}
    />
  );
}

/** What the address asks for, and where to go when it is done. */
const findSet = (
  { games, measures }: SavedGames,
  solved: SolvedMoments,
  timeClass: TimeClass | null,
  query: Record<string, string | string[] | undefined>
): Omit<PracticeSet, "moves"> & { moves: MoveToPractise[] } => {
  const read = (name: string) => {
    const value = query[name];
    return typeof value === "string" ? value : undefined;
  };
  const habit = read("habit");
  if (isHabit(habit)) {
    const stats = getHomeStats(games, measures, solved, timeClass);
    const finding =
      stats.status === "ready"
        ? stats.findings.find(({ kind }) => kind === habit)
        : undefined;
    return {
      name: finding ? nameMistakes(finding, false) : "Moves to practise",
      back: { label: "Back to the list", href: routes.habit(habit) },
      moves: finding?.picked ?? [],
    };
  }
  const stage = read("stage");
  if (!isStage(stage)) {
    const stats = getHomeStats(games, measures, solved, timeClass);
    return {
      name: "Moves to practise",
      back: { label: "Back to Home", href: routes.home },
      moves: stats.status === "ready" ? stats.movesToPractise : [],
    };
  }
  const details = getStageDetails(stage, games, measures, solved, timeClass);
  const wanted = {
    group: read("group"),
    filter: read("filter"),
    task: read("task"),
  };
  const title = STAGES.find(({ id }) => id === stage)?.title ?? "";
  return {
    name: details ? describeSet(details, wanted) : title,
    back: {
      label: `Back to ${title.toLowerCase()}`,
      href: routes.stage(stage),
    },
    moves: details ? pickSet(details, wanted, solved) : [],
  };
};

/** One after another, so that a set doesn't hold up the page. */
const readMoves = async (
  moves: MoveToPractise[],
  isGone: () => boolean
): Promise<PracticeMove[]> => {
  const found: PracticeMove[] = [];
  for (const move of moves) {
    if (isGone()) break;
    try {
      const analysis = await progress.getAnalysis(move.game.id, "quick");
      const ready =
        analysis && toPracticeMove(move, relabel(move.game, analysis));
      if (ready) found.push(ready);
    } catch (error) {
      console.error(error);
    }
  }
  return found;
};
