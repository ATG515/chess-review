import {
  type BlunderCause,
  type BlunderGroup,
  type BlunderNode,
  type EndgameKind,
  findTrail,
  type MovedPiece,
  type StageDetails,
  type StageSet,
  type ThinkingTime,
} from "@/lib/stats";
import {
  type ChartView,
  countOf,
  type EmptyView,
  type StageChoice,
} from "./describeStage";
import { openTrail, toPath } from "./openTrail";

/** Everything here only puts numbers from `src/lib/stats` into words. */

export type BlunderDetails = Exclude<StageDetails, { stage: "opening" }>;

export const describeBlunders = (
  { blunders, played }: BlunderDetails,
  choice: StageChoice
): ChartView => {
  const { trail, current, steps, bars, selected, core } = openTrail(
    blunders,
    choice.group,
    ({ count }) => count
  );
  return {
    headline: describeHeadline(blunders, played),
    filters: [],
    chart: bars.length
      ? {
          unit: "blunder",
          moment: "Before the blunder",
          trail: steps.map(({ id, node }) => ({
            id,
            label:
              node.group.kind === "all" ? "All reasons" : nameBar(node.group),
          })),
          bars: bars.map(({ id, node }) => ({
            id,
            label: nameBar(node.group),
            count: node.count,
            ahead: node.standings.better,
            level: node.standings.level,
            behind: node.standings.worse,
            opens: node.children.length > 0,
            isCore: id === core,
          })),
          selected,
        }
      : undefined,
    empty: describeEmpty(trail),
    set: { group: toPath(trail) || undefined },
    outOf: current.count,
  };
};

const describeHeadline = (
  { count, children }: BlunderNode,
  played: number
): ChartView["headline"] => {
  const biggest = children.at(0);
  if (!biggest) {
    return played
      ? { first: "No blunders here.", second: "Keep it that way." }
      : { first: "None of your games", second: "got this far yet." };
  }
  const { group } = biggest;
  if (group.kind !== "cause" || (biggest.count === 1 && count > 1)) {
    return {
      first: `Your ${count} blunders came`,
      second: "for different reasons.",
    };
  }
  return {
    first: countOf(biggest.count, count, "blunder", "of your"),
    second: CAUSES[group.cause].headline,
  };
};

/** There are blunders, but the better move is not known for any of them. */
const describeEmpty = (trail: BlunderNode[]): EmptyView => {
  const { count, group } = trail[trail.length - 1];
  const [root] = trail;
  const other = root.children.find(({ moves }) => moves.length);
  return {
    title: nameGroup(group),
    note: count === 1 ? "1 blunder" : `${count} blunders`,
    isGood: !count,
    headline: count
      ? { first: "Nothing to practise", second: "from here." }
      : { first: "No blunders", second: "here." },
    text: count
      ? "No better move is known for these positions."
      : "You kept your head in these positions.",
    next: other && {
      label: "See other blunders",
      choice: { group: other.id },
    },
  };
};

/** "Left something to be taken", over the board and while practising. */
export const nameBlunderSet = (
  { blunders }: BlunderDetails,
  { group }: StageSet
): string => nameGroup(findTrail(blunders, group).at(-1)!.group);

const CAUSES: Record<BlunderCause, { name: string; headline: string }> = {
  "left-something-to-take": {
    name: "Left something to be taken",
    headline: "from leaving something to be taken.",
  },
  "weakened-position": {
    name: "Weakened your position",
    headline: "from weakening your position.",
  },
  "walked-into-tactic": {
    name: "Walked into a tactic",
    headline: "from walking into a tactic.",
  },
  "missed-winning-material": {
    name: "Missed winning material",
    headline: "from missing winning material.",
  },
};

const ENDINGS: Record<EndgameKind, string> = {
  rooks: "Rook endings",
  "minor-pieces": "Knights, bishops and pawns",
  queens: "Queens still on",
};

const TAKEN = {
  attacked: "Already under attack",
  moved: "Moved into attack",
  opened: "Opened to attack",
};

const TIMES: Record<ThinkingTime, string> = {
  "under-5": "Thought for under 5 seconds",
  "5-to-10": "Thought for 5 to 10 seconds",
  "10-to-30": "Thought for 10 to 30 seconds",
  "30-or-more": "Thought for 30 seconds or more",
};

/** Beside a bar. What the bars above it say doesn't need saying again. */
const nameBar = (group: BlunderGroup): string => {
  switch (group.kind) {
    case "lost":
      return `Your ${group.piece}`;
    case "attacker":
      return `By their ${group.piece}`;
    case "winner":
      return `With your ${group.piece}`;
    case "moved":
      return `${capitalise(group.piece)} moves`;
    default:
      return nameGroup(group);
  }
};

/** On its own, away from the chart. */
const nameGroup = (group: BlunderGroup): string => {
  switch (group.kind) {
    case "all":
      return "Your blunders";
    case "cause":
      return CAUSES[group.cause].name;
    case "ending":
      return ENDINGS[group.ending];
    case "taken":
      return TAKEN[group.was];
    case "lost":
      return `Lost your ${group.piece}`;
    case "attacker":
      return `Caught by their ${group.piece}`;
    case "winner":
      return `Missed a win with your ${group.piece}`;
    case "moved":
      return `Weakened by a ${group.piece} move`;
    case "time":
      return TIMES[group.time];
  }
};

const capitalise = (piece: MovedPiece) =>
  piece[0].toUpperCase() + piece.slice(1);
