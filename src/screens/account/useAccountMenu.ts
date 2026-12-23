import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { LinkedAccount } from "@/lib/progress";
import { type MenuEntry, showToast } from "@/ui";
import {
  gameChecks,
  type GameChecksState,
  useCurrentAccount,
} from "../game-checks";
import { SITES } from "../sites";
import { describeNoNewGames } from "./describeNoNewGames";
import { useAccountChoices } from "./useAccountChoices";

/** What the account button in the sidebar and the tab bar opens. */
export function useAccountMenu(onLogOut: () => void) {
  const router = useRouter();
  const { shown } = useCurrentAccount();
  const { label, choices } = useAccountChoices();
  if (!label) return {};

  const items: MenuEntry[] = [
    ...choices,
    "divider",
    {
      label: "Get new games",
      icon: "refresh",
      onSelect: () => getNewGames(shown),
    },
    {
      label: "Settings",
      icon: "settings",
      onSelect: () => void router.push(routes.settings),
    },
    "divider",
    { label: "Log out", icon: "log-out", tone: "danger", onSelect: onLogOut },
  ];
  return { account: label, accountItems: items };
}

/** Stays on the page, and says what came of it. */
const getNewGames = (accounts: LinkedAccount[]) => {
  const { phase: now, lastUpdate: before } = gameChecks.getState();
  if (now === "collecting") {
    showToast({ message: "Still getting your games" });
    return;
  }
  if (now === "checking" || now === "finishing") {
    showToast({ message: "Still checking the games you have" });
    return;
  }
  gameChecks.start(accounts, { refresh: true });

  const stop = gameChecks.watch(() => {
    const { phase, lastUpdate } = gameChecks.getState();
    if (phase === "failed" || phase === "idle") {
      if (phase === "failed" || !gameChecks.getState().accounts) stop();
      return;
    }
    if (!lastUpdate || lastUpdate === before) return;
    stop();
    showToast(describeUpdate(lastUpdate));
  });
};

const describeUpdate = ({
  newGames,
  answered,
  site,
  listedAt,
}: NonNullable<GameChecksState["lastUpdate"]>): Parameters<
  typeof showToast
>[0] => {
  const { name } = SITES[site];
  const found = `${newGames} new ${newGames === 1 ? "game" : "games"}`;
  if (!answered) {
    const problem = `${name} isn’t answering. Try again later.`;
    // Another account's site may have answered.
    return {
      message: newGames ? `${found}. ${problem}` : problem,
      tone: "error",
    };
  }
  return {
    message: newGames ? found : describeNoNewGames(name, listedAt),
    tone: "success",
  };
};
