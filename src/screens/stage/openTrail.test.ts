import { describe, expect, it } from "vitest";
import type { TreeNode } from "@/lib/stats";
import { openTrail } from "./openTrail";

interface Node extends TreeNode<Node> {
  count: number;
}
const node = (id: string, count: number, children: Node[] = []): Node => ({
  id,
  count,
  children,
});

const root = node("all", 14, [
  node("left", 8, [
    node("attacked", 6, [node("pawn", 2), node("bishop", 2), node("rook", 1)]),
    node("moved", 2),
  ]),
  node("tactic", 3, [node("rook", 2), node("pawn", 1)]),
  node("missed", 1),
]);
const findCore = (path?: string) =>
  openTrail(root, path, ({ count }) => count).core;

describe("the core problem", () => {
  it("is the biggest bar, on every level down to it", () => {
    expect(findCore()).toBe("left");
    expect(findCore("left")).toBe("left/attacked");
  });

  it("is left out when two bars are equally big", () => {
    expect(findCore("left/attacked")).toBeUndefined();
  });

  it("is not part of a smaller problem", () => {
    expect(findCore("tactic")).toBeUndefined();
  });

  it("stays when a bar that can't be split is pressed", () => {
    expect(findCore("left/moved")).toBe("left/attacked");
  });

  it("happened more than once", () => {
    const once = node("all", 1, [node("a", 1), node("b", 0)]);
    expect(openTrail(once, undefined, ({ count }) => count).core).toBe(
      undefined
    );
  });
});
