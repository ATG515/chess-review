import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { routes } from "@/config/routes";
import {
  gameChecks,
  useCurrentAccount,
  useGameChecks,
  useStartChecks,
} from "../game-checks";
import { SaveProgressPrompt } from "../save-progress";
import { useSavedGames } from "../saved-games";
import { toAccountsKey } from "../sites";
import { describeHome } from "./describeHome";
import { HomePlaceholder } from "./HomePlaceholder";
import { HomeScreen } from "./HomeScreen";

/** Home with the player's own games. Sends new players to sign in. */
export function HomePage() {
  const { replace } = useRouter();
  const { ready, account, shown } = useCurrentAccount();
  const saved = useSavedGames(shown);
  const checks = useGameChecks();
  const [wasReading, setWasReading] = useState(false);
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void replace(routes.login);
  }, [isNew, replace]);
  useStartChecks();

  if (!account || !saved) return <HomePlaceholder />;
  const view = describeHome({
    accounts: shown,
    ...saved,
    // Just after switching, the job may still be about the other account.
    checks:
      toAccountsKey(checks.accounts ?? []) === toAccountsKey(shown)
        ? checks
        : { phase: "idle", collected: 0, toCheck: 0, checked: 0 },
    wasReading,
    now: new Date(),
  });
  const isReading = view.kind === "reading";
  if (isReading !== wasReading) setWasReading(isReading);

  return (
    <HomeScreen
      view={view}
      notice={<SaveProgressPrompt />}
      onRetry={() => void gameChecks.start(shown)}
    />
  );
}
