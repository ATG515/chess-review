import { expect, it } from "vitest";
import { describeWait } from "./retryWait";

it.each([
  [9_000, "in a few seconds"],
  [55_000, "in a minute"],
  [61_000, "in 2 minutes"],
  [30 * 60_000, "in 30 minutes"],
])("describes %i ms as %s", (ms, text) => {
  expect(describeWait(ms)).toBe(text);
});
