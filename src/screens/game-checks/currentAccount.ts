import { useSyncExternalStore } from "react";
import type { ChessAccount } from "@/core";
import { type LinkedAccount, progress } from "@/lib/progress";
import { noteKnownPlayer } from "../knownPlayer";
import { isSameAccount, toAccountKey } from "../sites";

/** Which chess accounts the app is about, when someone has linked several. */
export interface CurrentAccount {
  /** False until it has been read. */
  ready: boolean;
  /**
   * The one chosen, or the first when all are. For where only one name fits.
   * Without one, people belong on /login.
   */
  account?: LinkedAccount;
  /** Whose games the screens show: the one chosen, or all of them. */
  shown: LinkedAccount[];
  /** Every linked account. */
  accounts: LinkedAccount[];
}

/** To see the games of every account together. */
export const ALL_ACCOUNTS = "all";

const SETTING = "currentAccount";
const UNKNOWN: CurrentAccount = { ready: false, shown: [], accounts: [] };

let current = UNKNOWN;
let stopWatching: (() => void) | undefined;
let lastRead = 0;
const listeners = new Set<() => void>();

/** Reads what is saved right now, which `useCurrentAccount` may be behind on. */
export const readCurrentAccount = async (): Promise<CurrentAccount> => {
  const number = ++lastRead;
  const [accounts, chosen] = await Promise.all([
    progress.listChessAccounts(),
    progress.getSetting<string>(SETTING),
  ]);
  const account =
    accounts.find((item) => toAccountKey(item) === chosen) ?? accounts[0];
  const shown = chosen === ALL_ACCOUNTS ? accounts : account ? [account] : [];
  const next = { ready: true, account, shown, accounts };

  // Reading gives new objects each time. Only a real change redraws.
  const isNewest = number === lastRead;
  if (isNewest) noteKnownPlayer(account !== undefined);
  if (isNewest && JSON.stringify(next) !== JSON.stringify(current)) {
    current = next;
    listeners.forEach((listener) => listener());
  }
  return next;
};

const readAgain = () => readCurrentAccount().catch(console.error);

const watch = (listener: () => void) => {
  listeners.add(listener);
  if (!stopWatching) {
    // An empty list means logging in or out may have changed everything.
    const stopGames = progress.subscribe((ids) => {
      if (!ids.length) void readAgain();
    });
    // Accounts from another device arrive while syncing.
    const stopState = progress.watchState(() => {
      if (progress.getState().status !== "syncing") void readAgain();
    });
    stopWatching = () => {
      stopGames();
      stopState();
    };
    void readAgain();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    stopWatching?.();
    stopWatching = undefined;
  };
};

export const useCurrentAccount = () =>
  useSyncExternalStore(
    watch,
    () => current,
    () => UNKNOWN
  );

/** Links the account and shows it, together with any others. */
export const addAccount = async (account: LinkedAccount) => {
  const others = await progress.listChessAccounts();
  const isAnother =
    others.length > 0 && !others.some((item) => isSameAccount(item, account));
  await progress.saveChessAccount(account);
  await switchAccount(isAnother ? ALL_ACCOUNTS : account);
};

export const switchAccount = async (
  choice: ChessAccount | typeof ALL_ACCOUNTS
) => {
  await progress.saveSetting(
    SETTING,
    choice === ALL_ACCOUNTS ? choice : toAccountKey(choice)
  );
  await readCurrentAccount();
};

/** Also deletes its games from here. */
export const removeAccount = async (account: ChessAccount) => {
  await progress.removeChessAccount(account);
  await readCurrentAccount();
};
