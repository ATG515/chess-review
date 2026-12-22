import { useRouter } from "next/router";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { GameId } from "@/core";
import { routes } from "@/config/routes";
import {
  gameChecks,
  switchAccount,
  useCurrentAccount,
  useGameChecks,
} from "../game-checks";
import { useSavedGames } from "../saved-games";
import { SITES } from "../sites";
import { describeMyGames } from "./describeMyGames";
import { type Filters, readFilters, toQuery } from "./filters";
import { MyGamesPlaceholder } from "./MyGamesPlaceholder";
import { MyGamesScreen } from "./MyGamesScreen";
import { useCheckGame } from "./useCheckGame";
import { useComputerGames } from "./useComputerGames";

/** My games with the player's own games. Sends new players to sign in. */
export function MyGamesPage() {
  const router = useRouter();
  const { ready, account } = useCurrentAccount();
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void router.replace(routes.login);
    // Only when that becomes known. The router is a new object on each page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
  useEffect(() => {
    if (account) gameChecks.start(account);
  }, [account]);

  // The address is only known in the browser.
  if (!router.isReady || !account) return <MyGamesPlaceholder />;
  return <Games />;
}

function Games() {
  const router = useRouter();
  const { account, accounts } = useCurrentAccount();
  const saved = useSavedGames(account);
  const computer = useComputerGames();
  const checks = useGameChecks();
  const { checking, check } = useCheckGame();
  const [filters, setFilters] = useState(() => readFilters(router.query));
  // The pressed control answers at once. The list follows when it is ready.
  const listFilters = useDeferredValue(filters);

  const all = useMemo(() => {
    if (!saved || !computer) return undefined;
    const accuracies = new Map<GameId, number>(computer.accuracies);
    for (const [id, { accuracy }] of saved.measures) {
      accuracies.set(id, accuracy);
    }
    return { games: [...saved.games, ...computer.games], accuracies };
  }, [saved, computer]);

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
  if (!account || !all || isWaiting) return <MyGamesPlaceholder />;

  const view = describeMyGames({
    ...all,
    ratings: account.profile?.ratings,
    filters: listFilters,
    checking: phase === "checking" ? { checked, toCheck } : undefined,
    now: new Date(),
  });
  const nameOf = ({ username, site }: typeof account) =>
    `${username} on ${SITES[site].name}`;

  return (
    <MyGamesScreen
      view={view}
      filters={filters}
      onChange={change}
      player={account.username}
      playerLabel={nameOf(account)}
      playerItems={[
        ...accounts.map((item) => ({
          label: nameOf(item),
          selected: item === account,
          onSelect: () => {
            if (item !== account) void switchAccount(item);
          },
        })),
        "divider",
        {
          label: "Add another account",
          icon: "plus",
          onSelect: () => void router.push(routes.login),
        },
      ]}
      checking={checking}
      onCheck={check}
    />
  );
}
