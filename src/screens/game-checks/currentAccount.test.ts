import { expect, it, vi } from "vitest";
import type { LinkedAccount } from "@/lib/progress";

const saved = vi.hoisted(() => ({
  accounts: [] as LinkedAccount[],
  chosen: undefined as string | undefined,
}));
vi.mock("@/lib/progress", () => ({
  progress: {
    listChessAccounts: async () => saved.accounts,
    getSetting: async () => saved.chosen,
    saveSetting: async (_: string, value: string) =>
      void (saved.chosen = value),
    saveChessAccount: async (account: LinkedAccount) =>
      void (saved.accounts = [
        ...saved.accounts.filter(
          ({ username }) => username !== account.username
        ),
        account,
      ]),
    removeChessAccount: async ({ username }: LinkedAccount) =>
      void (saved.accounts = saved.accounts.filter(
        (account) => account.username !== username
      )),
  },
}));

import {
  addAccount,
  readCurrentAccount,
  removeAccount,
  switchAccount,
} from "./currentAccount";

it("finds the chess account that has just arrived from another device", async () => {
  expect((await readCurrentAccount()).account).toBeUndefined();

  const ann: LinkedAccount = { site: "chesscom", username: "Ann" };
  const bob: LinkedAccount = { site: "lichess", username: "Bob" };
  saved.accounts = [ann, bob];
  saved.chosen = "lichess:bob";

  // Two readers at once both get the answer, not only the last one.
  const [first, second] = await Promise.all([
    readCurrentAccount(),
    readCurrentAccount(),
  ]);
  expect(first.account).toEqual(bob);
  expect(second.account).toEqual(bob);
});

it("shows all accounts together once there is a second one", async () => {
  const ann: LinkedAccount = { site: "chesscom", username: "Ann" };
  const bob: LinkedAccount = { site: "lichess", username: "Bob" };
  saved.accounts = [];
  saved.chosen = undefined;

  await addAccount(ann);
  expect(await readCurrentAccount()).toMatchObject({ shown: [ann] });
  await addAccount(bob);
  expect(await readCurrentAccount()).toMatchObject({
    account: ann,
    shown: [ann, bob],
  });

  await switchAccount(bob);
  expect(await readCurrentAccount()).toMatchObject({
    account: bob,
    shown: [bob],
  });
  // Adding one that is already here only picks it.
  await addAccount(ann);
  expect((await readCurrentAccount()).shown).toEqual([ann]);
});

it("goes back to one account when the other is removed", async () => {
  const ann: LinkedAccount = { site: "chesscom", username: "Ann" };
  const bob: LinkedAccount = { site: "lichess", username: "Bob" };
  saved.accounts = [ann, bob];
  saved.chosen = "all";
  await removeAccount(ann);
  expect(await readCurrentAccount()).toMatchObject({
    account: bob,
    shown: [bob],
  });
});
