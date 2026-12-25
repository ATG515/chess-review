import { findTrail, type TreeNode } from "@/lib/stats";

/** What is open in a chart that goes down level by level. */
export interface OpenTrail<Node> {
  /** From the top down to what was pressed. */
  trail: Node[];
  /** What was pressed. */
  current: Node;
  /** From the top down to the one whose parts are the bars. */
  above: Node[];
  /** What the address and the chart call each step. */
  steps: { id: string; node: Node }[];
  bars: { id: string; node: Node }[];
  /** The pressed bar, when it can't be split. */
  selected?: string;
}

export const openTrail = <Node extends TreeNode<Node>>(
  root: Node,
  path: string | undefined
): OpenTrail<Node> => {
  const trail = findTrail(root, path);
  const current = trail[trail.length - 1];
  // Something that can't be split stays a bar among its siblings.
  const above =
    current.children.length || trail.length === 1 ? trail : trail.slice(0, -1);
  const shown = above[above.length - 1];
  return {
    trail,
    current,
    above,
    steps: above.map((node, index) => ({
      id: toPath(above.slice(0, index + 1)),
      node,
    })),
    bars: shown.children.map((node) => ({
      id: toPath([...above, node]),
      node,
    })),
    selected: shown === current ? undefined : toPath(trail),
  };
};

/** The ids on the way down, without the top. */
export const toPath = (nodes: { id: string }[]): string =>
  nodes
    .slice(1)
    .map(({ id }) => id)
    .join("/");
