import { expect, it } from "vitest";
import { SIDEBAR, snapWidth } from "./sidebarWidth";

it("follows the edge between the narrowest and the widest", () => {
  expect(snapWidth(251.4)).toBe(251);
  expect(snapWidth(900)).toBe(SIDEBAR.max);
});

it("holds at the narrowest, then snaps shut", () => {
  expect(snapWidth(199)).toBe(SIDEBAR.min);
  expect(snapWidth(136)).toBe(SIDEBAR.min);
  expect(snapWidth(135)).toBe(SIDEBAR.closed);
  expect(snapWidth(-50)).toBe(SIDEBAR.closed);
});
