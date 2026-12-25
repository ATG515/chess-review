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
  /** The bar to look into first. */
  core?: string;
}

export const openTrail = <Node extends TreeNode<Node>>(
  root: Node,
  path: string | undefined,
  /** How bad it is. Nothing or 1 is never the core of a problem. */
  weigh: (node: Node) => number
): OpenTrail<Node> => {
  const trail = findTrail(root, path);
  const current = trail[trail.length - 1];
  // Something that can't be split stays a bar among its siblings.
  const above =
    current.children.length || trail.length === 1 ? trail : trail.slice(0, -1);
  const shown = above[above.length - 1];
  // Below something that isn't the core problem, nothing is.
  const isOnCore = above
    .slice(1)
    .every((node, index) => node === findCore(above[index], weigh));
  const core = isOnCore ? findCore(shown, weigh) : undefined;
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
    core: core && toPath([...above, core]),
  };
};

/** The one that clearly weighs most, among at least two. */
const findCore = <Node extends TreeNode<Node>>(
  { children }: Node,
  weigh: (node: Node) => number
): Node | undefined => {
  if (children.length < 2) return undefined;
  const [first, second] = [...children].sort((a, b) => weigh(b) - weigh(a));
  return weigh(first) > Math.max(1, weigh(second)) ? first : undefined;
};

/** The ids on the way down, without the top. */
export const toPath = (nodes: { id: string }[]): string =>
  nodes
    .slice(1)
    .map(({ id }) => id)
    .join("/");
