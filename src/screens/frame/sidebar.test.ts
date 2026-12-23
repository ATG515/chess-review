import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_SIDEBAR } from "@/ui";
import { readSidebar, startSidebar } from "./sidebar";

afterEach(() => vi.unstubAllGlobals());

it("reads what was kept", () => {
  const kept = { width: 280, pages: false, boards: true };
  expect(readSidebar(JSON.stringify(kept))).toEqual(kept);
});

it("starts as usual when nothing useful was kept", () => {
  for (const saved of [null, "{", "null", '{"width":9000,"pages":true}']) {
    expect(readSidebar(saved)).toEqual(DEFAULT_SIDEBAR);
  }
});

it("sets both widths before the page is drawn", () => {
  const setProperty = vi.fn();
  vi.stubGlobal("localStorage", {
    getItem: () => '{"width":280,"pages":true,"boards":false}',
  });
  vi.stubGlobal("document", { documentElement: { style: { setProperty } } });
  new Function(startSidebar)();
  expect(setProperty.mock.calls).toEqual([
    ["--sidebar-pages", "280px"],
    ["--sidebar-boards", "72px"],
  ]);
});
