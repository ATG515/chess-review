import { expect, test } from "vitest";
import { withoutDetails } from "./withoutDetails";

const site = "https://example.com";

test.each([
  ["/", "/"],
  ["/games", "/games"],
  ["/home/opening", "/home/opening"],
  ["/login?site=lichess&player=ann", "/login"],
  ["/login?from=google&code=secret", "/login"],
  ["/login#access_token=secret", "/login"],
  ["/games/chesscom%3A123?move=4", "/games/[id]"],
  ["/games/chesscom:123", "/games/[id]"],
  ["/games/[id]", "/games/[id]"],
])("counts %s as %s", (address, counted) => {
  expect(withoutDetails(site + address)).toBe(site + counted);
});
