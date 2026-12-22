import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import type { ChessAccount } from "@/core";
import { routes } from "@/config/routes";
import { gameChecks, useCurrentAccount, useGameChecks } from "../game-checks";
import { SaveProgressPrompt } from "../save-progress";
import { useSavedGames } from "../saved-games";
import { describeHome } from "./describeHome";
import { HomePlaceholder } from "./HomePlaceholder";
import { HomeScreen } from "./HomeScreen";

/** Home with the player's own games. Sends new players to sign in. */
export function HomePage() {
  const { replace } = useRouter();
  const { ready, account } = useCurrentAccount();
  const { site, username } = account ?? {};
  const saved = useSavedGames(account);
  const checks = useGameChecks();
  const [wasReading, setWasReading] = useState(false);

  useEffect(() => {
    if (ready && !username) void replace(routes.login);
  }, [ready, username, replace]);

  useEffect(() => {
    if (site && username) void gameChecks.start({ site, username });
  }, [site, username]);

  if (!account || !saved) return <HomePlaceholder />;
  const view = describeHome({
    username: account.username,
    site: account.site,
    profileRatings: account.profile?.ratings,
    ...saved,
    // Just after switching, the job may still be about the other account.
    checks: isSame(checks.account, account)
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
      onRetry={() => void gameChecks.start(account)}
    />
  );
}

const isSame = (a: ChessAccount | undefined, b: ChessAccount) =>
  a?.site === b.site && a.username.toLowerCase() === b.username.toLowerCase();
