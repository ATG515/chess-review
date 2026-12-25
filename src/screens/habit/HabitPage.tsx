import { useRouter } from "next/router";
import { useEffect, useMemo } from "react";
import { routes } from "@/config/routes";
import { getHomeStats, type HabitKind } from "@/lib/stats";
import { EmptyState } from "@/ui";
import {
  useCountedGames,
  useCurrentAccount,
  useStartChecks,
} from "../game-checks";
import { useSolved } from "../saved-games";
import { useTimeClass } from "../time-class";
import { isHabit } from "./describeHabit";
import { HabitScreen } from "./HabitScreen";

/** Reads which habit from the address. Sends new players to sign in. */
export function HabitPage() {
  const router = useRouter();
  const { habit } = router.query;
  const isUnknown = router.isReady && !isHabit(habit);
  useEffect(() => {
    if (isUnknown) void router.replace(routes.home);
    // Only when that becomes known. The router is a new object on each page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnknown]);
  return isHabit(habit) ? <OneHabit key={habit} habit={habit} /> : null;
}

function OneHabit({ habit }: { habit: HabitKind }) {
  const { replace } = useRouter();
  const { ready, account, shown } = useCurrentAccount();
  const solved = useSolved();
  const timeClass = useTimeClass();
  const saved = useCountedGames(shown, timeClass);
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void replace(routes.login);
  }, [isNew, replace]);
  useStartChecks();

  const finding = useMemo(() => {
    if (!saved || !solved || timeClass === undefined) return undefined;
    const { games, measures } = saved;
    const stats = getHomeStats(games, measures, solved, timeClass);
    return stats.status === "ready"
      ? stats.findings.find(({ kind }) => kind === habit)
      : undefined;
  }, [saved, solved, habit, timeClass]);

  if (!saved || !solved || timeClass === undefined) {
    return <div role="region" aria-busy aria-label="Loading your moves" />;
  }
  if (!finding) {
    return (
      <EmptyState
        icon="target"
        title="Nothing to show"
        accent="here now."
        body="Home always shows what costs you most in your latest games."
        action={{ label: "Back to Home", href: routes.home }}
      />
    );
  }
  return <HabitScreen finding={finding} />;
}
