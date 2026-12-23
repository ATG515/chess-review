import { useRouter } from "next/router";
import { useEffect, useMemo } from "react";
import { routes } from "@/config/routes";
import { getHomeStats, type HabitKind } from "@/lib/stats";
import { EmptyState } from "@/ui";
import { gameChecks, useCurrentAccount } from "../game-checks";
import { useSavedGames } from "../saved-games";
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
  const { ready, account } = useCurrentAccount();
  const saved = useSavedGames(account);
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void replace(routes.login);
  }, [isNew, replace]);
  useEffect(() => {
    if (account) void gameChecks.start(account);
  }, [account]);

  const finding = useMemo(() => {
    const stats = saved && getHomeStats(saved.games, saved.measures);
    return stats?.status === "ready"
      ? stats.findings.find(({ kind }) => kind === habit)
      : undefined;
  }, [saved, habit]);

  if (!saved) {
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
