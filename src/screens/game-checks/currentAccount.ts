import { useSyncExternalStore } from "react";
import type { ChessAccount } from "@/core";
import { type LinkedAccount, progress } from "@/lib/progress";

/** Which chess account the app is about, when someone has linked several. */
export interface CurrentAccount {
  /** False until it has been read. */
  ready: boolean;
  /** The one confirmed or chosen last. Without one, people belong on /login. */
  account?: LinkedAccount;
  accounts: LinkedAccount[];
}

const SETTING = "currentAccount";
const UNKNOWN: CurrentAccount = { ready: false, accounts: [] };

const toText = ({ site, username }: ChessAccount) =>
  `${site}:${username.toLowerCase()}`;

let current = UNKNOWN;
let stopWatching: (() => void) | undefined;
let lastRead = 0;
const listeners = new Set<() => void>();

const read = async () => {
  const number = ++lastRead;
  const [accounts, chosen] = await Promise.all([
    progress.listChessAccounts(),
    progress.getSetting<string>(SETTING),
  ]);
  if (number !== lastRead) return;

  const account =
    accounts.find((item) => toText(item) === chosen) ?? accounts[0];
  const next = { ready: true, account, accounts };
  // Reading gives new objects each time. Only a real change redraws.
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((listener) => listener());
};

const readAgain = () => read().catch(console.error);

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

/** Links the account and makes it the current one. */
export const saveCurrentAccount = async (account: LinkedAccount) => {
  await progress.saveChessAccount(account);
  await switchAccount(account);
};

export const switchAccount = async (account: ChessAccount) => {
  await progress.saveSetting(SETTING, toText(account));
  await read();
};

/** Also deletes its games from here. */
export const removeAccount = async (account: ChessAccount) => {
  await progress.removeChessAccount(account);
  await read();
};
