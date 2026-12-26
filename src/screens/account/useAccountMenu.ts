import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { MenuEntry } from "@/ui";
import { useCurrentAccount } from "../game-checks";
import { getNewGames } from "./getNewGames";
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
      onSelect: () =>
        getNewGames(
          shown,
          router.pathname === routes.games
            ? undefined
            : () => void router.push(routes.games)
        ),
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
