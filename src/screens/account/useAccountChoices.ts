import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { MenuEntry } from "@/ui";
import { ALL_ACCOUNTS, switchAccount, useCurrentAccount } from "../game-checks";
import { nameAccount, SITES } from "../sites";

/** What a button says about whose games are shown. */
export interface AccountLabel {
  username: string;
  site: string;
  /** In place of the initials. */
  avatar?: string;
}

/**
 * Whose games are shown, and the menu entries to change that. Without an
 * account there is no label.
 */
export function useAccountChoices(): {
  label?: AccountLabel;
  choices: MenuEntry[];
} {
  const router = useRouter();
  const { account, accounts, shown } = useCurrentAccount();
  if (!account) return { choices: [] };

  const isAll = shown.length > 1;
  const sites = [...new Set(accounts.map(({ site }) => SITES[site].name))];
  const label = isAll
    ? {
        username: "All accounts",
        site: sites.join(", "),
        avatar: String(accounts.length),
      }
    : { username: account.username, site: SITES[account.site].name };

  const change = (choice: Parameters<typeof switchAccount>[0]) =>
    void switchAccount(choice).catch(console.error);
  const choices: MenuEntry[] = [
    ...(accounts.length > 1
      ? [
          {
            label: "All accounts",
            selected: isAll,
            onSelect: () => change(ALL_ACCOUNTS),
          },
        ]
      : []),
    ...accounts.map((item) => ({
      label: nameAccount(item),
      selected: !isAll && item === account,
      onSelect: () => change(item),
    })),
    {
      label: "Add an account",
      icon: "plus",
      onSelect: () => void router.push(routes.addAccount),
    },
  ];
  return { label, choices };
}
