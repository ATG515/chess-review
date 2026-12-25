/** Things that can be split into smaller groups, again and again. */
export interface TreeNode<Node> {
  /** Unique among its siblings. */
  id: string;
  /** Empty when there is nothing to split. */
  children: Node[];
}

/** The way down to what an address or a click asks for, as far as it exists. */
export const findTrail = <Node extends TreeNode<Node>>(
  root: Node,
  path: string | undefined
): Node[] => {
  const trail = [root];
  for (const id of path?.split("/") ?? []) {
    const next = trail[trail.length - 1].children.find(
      (node) => node.id === id
    );
    if (!next) break;
    trail.push(next);
  }
  return trail;
};
