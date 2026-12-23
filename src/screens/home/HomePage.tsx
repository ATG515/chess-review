import { useRouter } from "next/router";
import { useEffect } from "react";
import { routes } from "@/config/routes";
import {
  gameChecks,
  useCurrentAccount,
  useGameChecks,
  useStartChecks,
} from "../game-checks";
import { SaveProgressPrompt } from "../save-progress";
import { useSavedGames, useSolved } from "../saved-games";
import { toAccountsKey } from "../sites";
import { describeHome } from "./describeHome";
import { HomePlaceholder } from "./HomePlaceholder";
import { HomeScreen } from "./HomeScreen";

/** Home with the player's own games. Sends new players to sign in. */
export function HomePage() {
  const { replace } = useRouter();
  const { ready, account, shown } = useCurrentAccount();
  const saved = useSavedGames(shown);
  const solved = useSolved();
  const checks = useGameChecks();
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void replace(routes.login);
  }, [isNew, replace]);
  useStartChecks();

  const view =
    account && saved && solved
      ? describeHome({
          accounts: shown,
          ...saved,
          solved,
          // Just after switching, the job may still be about the other account.
          checks:
            toAccountsKey(checks.accounts ?? []) === toAccountsKey(shown)
              ? checks
              : { phase: "idle", collected: 0, toCheck: 0, checked: 0 },
          now: new Date(),
        })
      : undefined;
  // The loading page shows how far it is, and comes back here when it's done.
  const isWaiting = view?.kind === "reading" && !checks.isEarly;
  useEffect(() => {
    if (isWaiting) void replace(routes.loading);
  }, [isWaiting, replace]);

  if (!view || isWaiting) return <HomePlaceholder />;
  return (
    <HomeScreen
      view={view}
      notice={<SaveProgressPrompt />}
      onRetry={() => void gameChecks.start(shown)}
    />
  );
}
