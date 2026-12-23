import type { Side } from "@/core";
import {
  findOpening,
  type OpeningLevel,
  type OpeningNode,
  type StageDetails,
  type StageSet,
} from "@/lib/stats";
import { type ChartView, countOf, type StageChoice } from "./describeStage";

/** Everything here only puts numbers from `src/lib/stats` into words. */

type OpeningDetails = Extract<StageDetails, { stage: "opening" }>;

const SIDES: Record<Side, string> = { white: "White", black: "Black" };

export const describeOpenings = (
  { sides }: OpeningDetails,
  choice: StageChoice
): ChartView => {
  const worst = findWorst(sides);
  const side =
    choice.filter === "white" || choice.filter === "black"
      ? choice.filter
      : (worst?.side ?? (sides.white.games ? "white" : "black"));
  const trail = findOpening(sides[side], choice.group);
  const current = trail[trail.length - 1];
  // Something that can't be split stays a bar among its siblings.
  const above =
    current.children.length || trail.length === 1 ? trail : trail.slice(0, -1);
  const shown = above[above.length - 1];
  const toPath = (nodes: OpeningNode[]) =>
    nodes
      .slice(1)
      .map(({ id }) => id)
      .join("/");

  return {
    headline: describeHeadline(sides, worst),
    // White's first moves and Black's answers are never in one row.
    filters: (["white", "black"] as const)
      .filter((id) => sides[id].games)
      .map((id) => ({ value: id, label: `${SIDES[id]} ${sides[id].games}` })),
    filter: side,
    openings: shown.children.length
      ? {
          trail: above.map((node, index) => ({
            id: toPath(above.slice(0, index + 1)),
            label: index ? nameNode(node) : "All first moves",
          })),
          bars: shown.children.map((node) => ({
            id: toPath([...above, node]),
            label: nameNode(node),
            games: node.games,
            ahead: node.standings.better,
            level: node.standings.level,
            behind: node.standings.worse,
            opens: node.children.length > 0,
          })),
          selected: shown === current ? undefined : toPath(trail),
        }
      : undefined,
    empty: `You were never behind ${describeWhere(trail, side)}.`,
    set: { filter: side, group: toPath(trail) || undefined },
    outOf: current.standings.worse,
  };
};

/** The first move that left the player behind most often, on either side. */
const findWorst = (sides: OpeningDetails["sides"]) =>
  (["white", "black"] as const)
    .flatMap((side) =>
      sides[side].children
        .filter(({ kind }) => kind !== "other")
        .map((node) => ({ side, node, behind: node.standings.worse }))
    )
    .filter(({ behind }) => behind)
    .sort((a, b) => b.behind - a.behind)[0];

const describeHeadline = (
  { white, black }: OpeningDetails["sides"],
  worst: ReturnType<typeof findWorst>
): ChartView["headline"] => {
  const all = white.standings.worse + black.standings.worse;
  if (!white.games && !black.games) {
    return { first: "No openings to show", second: "just yet." };
  }
  if (!all || !worst) {
    return all
      ? { first: "Your bad starts came", second: "from different openings." }
      : { first: "You start level or better", second: "in every game." };
  }
  if (worst.behind === 1 && all > 1) {
    return {
      first: `Your ${all} bad starts came`,
      second: "from different openings.",
    };
  }
  return {
    first: countOf(worst.behind, all, "bad start", "of your"),
    second: `from ${worst.node.name}.`,
  };
};

const OTHERS: Record<OpeningLevel, string> = {
  "first-move": "Other first moves",
  opening: "Other openings",
  variation: "Other variations",
};

const nameNode = ({ kind, level, name }: OpeningNode): string =>
  kind === "other" ? OTHERS[level] : name;

/** "after 1…d5", "in the Caro-Kann, Exchange" or "as Black" */
const describeWhere = (trail: OpeningNode[], side: Side): string => {
  const node = trail[trail.length - 1];
  if (node.kind === "side") return `as ${SIDES[side]}`;
  if (node.kind === "other") return `in ${OTHERS[node.level].toLowerCase()}`;
  if (node.kind === "line") return `after ${node.name}`;
  const parent = trail.find(
    ({ kind, level }) => kind === "named" && level === "opening"
  );
  return node.level === "variation" && parent && parent !== node
    ? `in ${parent.name}, ${node.name}`
    : `in ${node.name}`;
};

/** "Behind after 1…d5" */
export const nameOpeningSet = (
  { sides }: OpeningDetails,
  { group, filter }: StageSet
): string => {
  const side = filter === "white" || filter === "black" ? filter : undefined;
  return side
    ? `Behind ${describeWhere(findOpening(sides[side], group), side)}`
    : "Moves to practise";
};
