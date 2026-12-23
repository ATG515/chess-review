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
  },
}));

import { readCurrentAccount } from "./currentAccount";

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
