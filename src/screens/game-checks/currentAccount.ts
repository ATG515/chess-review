import type { ChessAccount } from "@/core";
import { type LinkedAccount, progress } from "@/lib/progress";

const SETTING = "currentAccount";

const toText = ({ site, username }: ChessAccount) =>
  `${site}:${username.toLowerCase()}`;

/** Links the account and makes it the one the app is about. */
export const saveCurrentAccount = async (account: LinkedAccount) => {
  await progress.saveChessAccount(account);
  await progress.saveSetting(SETTING, toText(account));
};

/**
 * The account someone confirmed last, or the first one if that was removed.
 * Undefined when nothing is linked: then they belong on /login.
 */
export const getCurrentAccount = async (): Promise<
  LinkedAccount | undefined
> => {
  const [accounts, current] = await Promise.all([
    progress.listChessAccounts(),
    progress.getSetting<string>(SETTING),
  ]);
  return accounts.find((item) => toText(item) === current) ?? accounts[0];
};
