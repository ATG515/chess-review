import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { LinkedAccount } from "@/lib/progress";
import { type MenuEntry, showToast } from "@/ui";
import { gameChecks, switchAccount, useCurrentAccount } from "../game-checks";
import { SITES } from "../sites";
import { describeNoNewGames } from "./describeNoNewGames";

/** What the account button in the sidebar and the tab bar opens. */
export function useAccountMenu(onLogOut: () => void) {
  const router = useRouter();
  const { account, accounts } = useCurrentAccount();
  if (!account) return {};

  const others: MenuEntry[] =
    accounts.length > 1
      ? [
          ...accounts.map((item) => ({
            label: item.username,
            selected: item === account,
            onSelect: () => {
              if (item !== account) void change(item);
            },
          })),
          "divider",
        ]
      : [];
  const items: MenuEntry[] = [
    ...others,
    {
      label: "Get new games",
      icon: "refresh",
      onSelect: () => getNewGames(account),
    },
    {
      label: "Settings",
      icon: "settings",
      onSelect: () => void router.push(routes.settings),
    },
    "divider",
    { label: "Log out", icon: "log-out", tone: "danger", onSelect: onLogOut },
  ];
  return {
    account: { username: account.username, site: SITES[account.site].name },
    accountItems: items,
  };
}

const change = async (account: LinkedAccount) => {
  await switchAccount(account);
  gameChecks.start(account);
};

/** Stays on the page, and says what came of it. */
const getNewGames = (account: LinkedAccount) => {
  const { phase: now, lastUpdate: before } = gameChecks.getState();
  if (now === "checking" || now === "finishing") {
    showToast({ message: "Still checking the games you have" });
    return;
  }
  gameChecks.start(account, { refresh: true });

  const stop = gameChecks.watch(() => {
    const { phase, lastUpdate } = gameChecks.getState();
    if (phase === "failed" || phase === "idle") {
      if (phase === "failed" || !gameChecks.getState().account) stop();
      return;
    }
    if (!lastUpdate || lastUpdate === before) return;
    stop();
    const { newGames, answered, listedAt } = lastUpdate;
    showToast(
      answered
        ? {
            message:
              newGames === 0
                ? describeNoNewGames(SITES[account.site].name, listedAt)
                : `${newGames} new ${newGames === 1 ? "game" : "games"}`,
            tone: "success",
          }
        : {
            message: `${SITES[account.site].name} isn’t answering. Try again later.`,
            tone: "error",
          }
    );
  });
};
