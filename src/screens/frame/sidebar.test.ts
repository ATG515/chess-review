import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_SIDEBAR } from "@/ui";
import { readSidebar, startSidebar } from "./sidebar";

afterEach(() => vi.unstubAllGlobals());

it("reads what was kept", () => {
  const kept = { width: 280, open: false };
  expect(readSidebar(JSON.stringify(kept))).toEqual(kept);
});

it("starts as usual when nothing useful was kept", () => {
  for (const saved of [null, "{", "null", '{"width":9000,"open":true}']) {
    expect(readSidebar(saved)).toEqual(DEFAULT_SIDEBAR);
  }
});

it("keeps the choice from when boards had a sidebar of their own", () => {
  const kept = '{"width":280,"pages":true,"boards":false}';
  expect(readSidebar(kept)).toEqual({ width: 280, open: true });
});

it.each([
  ['{"width":280,"open":true}', "280px"],
  ['{"width":280,"open":false}', "72px"],
  ['{"width":280,"pages":true,"boards":false}', "280px"],
])("sets the width before the page is drawn: %s", (kept, width) => {
  const setProperty = vi.fn();
  vi.stubGlobal("localStorage", { getItem: () => kept });
  vi.stubGlobal("document", { documentElement: { style: { setProperty } } });
  new Function(startSidebar)();
  expect(setProperty.mock.calls).toEqual([["--sidebar-width", width]]);
});
