import type { ChessAccount } from "@/core";

export type Site = ChessAccount["site"];

/** What people call each site, and a well-known name there as an example. */
export const SITES: Record<Site, { name: string; example: string }> = {
  chesscom: { name: "Chess.com", example: "MagnusCarlsen" },
  lichess: { name: "Lichess", example: "DrNykterstein" },
};

export const isSite = (value: unknown): value is Site =>
  value === "chesscom" || value === "lichess";

/** The same text for the same account, however its name is written. */
export const toAccountKey = ({ site, username }: ChessAccount) =>
  `${site}:${username.toLowerCase()}`;

export const toAccountsKey = (accounts: ChessAccount[]) =>
  accounts.map(toAccountKey).join(" ");

export const isSameAccount = (a: ChessAccount | undefined, b: ChessAccount) =>
  a !== undefined && toAccountKey(a) === toAccountKey(b);

/** "Ann on Chess.com" */
export const nameAccount = ({ site, username }: ChessAccount) =>
  `${username} on ${SITES[site].name}`;

/**
 * The shortest name that tells these accounts apart: the site's, or the
 * username when there are several on that site.
 */
export const nameAmong = (
  { site, username }: ChessAccount,
  accounts: ChessAccount[]
) =>
  accounts.filter((account) => account.site === site).length > 1
    ? username
    : SITES[site].name;
