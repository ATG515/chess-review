import { useRouter } from "next/router";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { GameId } from "@/core";
import { routes } from "@/config/routes";
import { getNewGames, useAccountChoices } from "../account";
import {
  useCurrentAccount,
  useGameChecks,
  useStartChecks,
} from "../game-checks";
import { useSavedGames } from "../saved-games";
import { nameAccount } from "../sites";
import { describeMyGames } from "./describeMyGames";
import { type Filters, readFilters, toQuery } from "./filters";
import { MyGamesPlaceholder } from "./MyGamesPlaceholder";
import { MyGamesScreen } from "./MyGamesScreen";
import { useCheckGame } from "./useCheckGame";
import { useOtherGames } from "./useOtherGames";

/** Review games with the player's own games. Sends new players to sign in. */
export function MyGamesPage() {
  const router = useRouter();
  const { ready, account } = useCurrentAccount();
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void router.replace(routes.login);
    // Only when that becomes known. The router is a new object on each page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
  useStartChecks();

  // The address is only known in the browser.
  if (!router.isReady || !account) return <MyGamesPlaceholder />;
  return <Games />;
}

function Games() {
  const router = useRouter();
  const { account, accounts, shown } = useCurrentAccount();
  const { label, choices } = useAccountChoices();
  const saved = useSavedGames(shown);
  const others = useOtherGames();
  const checks = useGameChecks();
  const { checking, check } = useCheckGame();
  const [filters, setFilters] = useState(() => readFilters(router.query));
  // The pressed control answers at once. The list follows when it is ready.
  const listFilters = useDeferredValue(filters);

  const all = useMemo(() => {
    if (!saved || !others) return undefined;
    const accuracies = new Map<GameId, number>(others.accuracies);
    for (const [id, { accuracy }] of saved.measures) {
      accuracies.set(id, accuracy);
    }
    return { games: [...saved.games, ...others.games], accuracies };
  }, [saved, others]);

  const change = (next: Filters) => {
    setFilters(next);
    void router.replace(
      { pathname: routes.games, query: toQuery(next) },
      undefined,
      { shallow: true, scroll: false }
    );
  };

  const { phase, checked, toCheck, collected } = checks;
  // Nothing to show yet, but the first games are on their way.
  const isWaiting =
    !all?.games.length &&
    (phase === "idle" || phase === "collecting" || collected > 0);
  if (!account || !label || !all || isWaiting) return <MyGamesPlaceholder />;

  const view = describeMyGames({
    ...all,
    accounts: shown,
    filters: listFilters,
    loadingOlder: phase === "collecting",
    checking: phase === "checking" ? { checked, toCheck } : undefined,
    now: new Date(),
  });

  return (
    <MyGamesScreen
      view={view}
      filters={filters}
      onChange={change}
      usernames={accounts.map(({ username }) => username)}
      avatar={label.avatar ?? label.username}
      accountLabel={shown.length > 1 ? label.username : nameAccount(account)}
      accountItems={choices}
      checking={checking}
      onCheck={check}
      onRefresh={() => getNewGames(shown)}
    />
  );
}
