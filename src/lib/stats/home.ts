import {
  countsInStatistics,
  type GameId,
  type GameOutcome,
  type GameRecord,
  outcomeForUser,
  type Side,
  type TimeClass,
} from "@/core";
import type { BlunderCause } from "./blunderCause";
import { type Finding, getFindings } from "./findings";
import { getHeadline, type Headline } from "./headline";
import {
  CLEARLY_AHEAD,
  type GameMeasures,
  getDrop,
  type PlayedMove,
  type Stage,
} from "./measureGame";
import { getShortName } from "./openingTree";
import type { SolvedMoments } from "./pickMoments";
import { getRatingStep } from "./ratings";

export interface CheckedGame {
  game: GameRecord;
  outcome: GameOutcome;
  measures: GameMeasures;
}

/** Home shows patterns from this many games on. */
export const GAMES_NEEDED = 10;
const LAST_GAMES = 20;
const MOVES_TO_PRACTISE = 3;
const OPENING_ROWS = 4;

/** The speeds Home can be about. Daily games are a different kind of chess. */
export const MAIN_TIME_CLASSES: TimeClass[] = [
  "rapid",
  "blitz",
  "bullet",
  "classical",
];

export type HomeStats = {
  /** The kind picked, or played most. All patterns are about these games only. */
  timeClass: TimeClass;
  /** Games of every kind. */
  progress: { checked: number; total: number };
} & (
  | { status: "too-few-games"; games: number; gamesToGo: number }
  /** There are enough games, but not enough of them are checked yet. */
  | { status: "checking" }
  | ({ status: "ready" } & HomePatterns)
);

export interface HomePatterns {
  /** Which games the patterns are from. */
  coverage: {
    checked: number;
    /** Games of this kind, checked or not. */
    played: number;
    /** When the oldest checked one ended (ISO 8601). */
    since: string;
  };
  headline: Headline;
  lastGames: LastGames;
  /** Oldest game first. Empty if no win slipped away. */
  movesToPractise: MoveToPractise[];
  flow: GameFlow;
  stages: Record<Stage, StageStats>;
  /** By opening and side, best first. */
  openings: WinRecord<{ opening: string; side: Side }>[];
  /** What went wrong in the middlegame, most common first. */
  middlegameCauses: { cause: BlunderCause; count: number }[];
  endgames: WinRecord<{ intoEndgame: GameMeasures["intoEndgame"] }>[];
  /** What costs the player most, across all stages. The strongest first. */
  findings: Finding[];
  /** What one game usually adds to the rating, or takes off it. */
  ratingStep?: number;
}

/** "win", "draw" and "loss" are for games in which the player was winning. */
export type SlipMark = GameOutcome | "never-ahead";

export interface LastGames {
  /** Oldest first, as the dots are drawn. */
  games: { id: GameId; mark: SlipMark }[];
  counts: Record<SlipMark, number>;
  /** Winning, but not won. */
  slipped: number;
}

export interface MoveToPractise extends PlayedMove {
  game: GameRecord;
}

export interface GameFlow {
  games: number;
  afterMove10: Record<GameMeasures["afterMove10"], number>;
  intoEndgame: Record<GameMeasures["intoEndgame"], number>;
  result: Record<GameOutcome, number>;
  toEndgame: {
    from: GameMeasures["afterMove10"];
    to: GameMeasures["intoEndgame"];
    games: number;
  }[];
  toResult: {
    from: GameMeasures["intoEndgame"];
    to: GameOutcome;
    games: number;
  }[];
  /** For "level or better in 26 of 30 games". */
  levelOrBetter: { games: number; of: number };
  /** Level or better after move 10, but worse going into the endgame. */
  lostInMiddlegame: number;
}

export interface StageStats {
  blunders: number;
  moves: number;
  tag: "holding-up" | "work-here";
}

export type WinRecord<Key> = Key & { won: number; games: number };

/**
 * Everything on Home except the ratings. `measures` comes from `measureGames`.
 * Only quick checks by one version of the engine count, because their numbers
 * must never be mixed. It is quick enough to call on the page.
 */
export const getHomeStats = (
  allGames: GameRecord[],
  measures: ReadonlyMap<GameId, GameMeasures>,
  /** What the player has found before, so that new moves come first. */
  solved?: SolvedMoments,
  /** The kind the player picked. Without one, the kind they play most. */
  wanted?: TimeClass | null
): HomeStats => {
  const { checked, played, ...base } = getCheckedGames(
    allGames,
    measures,
    wanted
  );
  if (played < GAMES_NEEDED) {
    return {
      ...base,
      status: "too-few-games",
      games: played,
      gamesToGo: GAMES_NEEDED - played,
    };
  }
  if (checked.length < GAMES_NEEDED) return { ...base, status: "checking" };

  return { ...base, status: "ready", ...getPatterns(checked, played, solved) };
};

/** The games that patterns are about: one kind, checked the same way. */
export const getCheckedGames = (
  allGames: GameRecord[],
  measures: ReadonlyMap<GameId, GameMeasures>,
  wanted?: TimeClass | null
): Pick<HomeStats, "timeClass" | "progress"> & {
  /** Games of this kind, checked or not. */
  played: number;
  /** Oldest first. */
  checked: CheckedGame[];
} => {
  const games = allGames.filter(
    (game) => countsInStatistics(game) && outcomeForUser(game)
  );
  const quick = games.flatMap((game) => {
    const found = measures.get(game.id);
    return found?.preset === "quick" ? [found] : [];
  });
  const version = Math.max(...quick.map((found) => found.version));
  const usable = new Map(
    quick
      .filter((found) => found.version === version)
      .map((found) => [found.gameId, found])
  );

  const timeClass = pickTimeClass(games, wanted);
  const played = games.filter((game) => game.timeClass === timeClass);
  return {
    timeClass,
    progress: { checked: usable.size, total: games.length },
    played: played.length,
    checked: played
      .flatMap((game): CheckedGame[] => {
        const outcome = outcomeForUser(game);
        const found = usable.get(game.id);
        return outcome && found ? [{ game, outcome, measures: found }] : [];
      })
      .sort((a, b) => a.game.endedAt.localeCompare(b.game.endedAt))
      .slice(-MOST_IN_PATTERNS),
  };
};

/** What someone plays now, not what they played most of the year. */
const RECENT_DAYS = 90;
/** With fewer in that time, this many of the newest. */
const RECENT_GAMES = 30;
/** Checking more than this takes too long, and says little about today. */
export const MOST_IN_PATTERNS = 500;

/**
 * The most played of the newest games, and the first of those when it's a tie,
 * so rapid.
 */
export const getMainTimeClass = (games: GameRecord[]): TimeClass => {
  const sorted = [...games].sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  const from = new Date(
    Date.parse(sorted[0]?.endedAt ?? "1970-01-01") -
      RECENT_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  const recent = sorted.filter(
    ({ endedAt }, index) => index < RECENT_GAMES || endedAt >= from
  );
  const countGames = (timeClass: TimeClass) =>
    recent.filter((game) => game.timeClass === timeClass).length;

  return MAIN_TIME_CLASSES.reduce((most, timeClass) =>
    countGames(timeClass) > countGames(most) ? timeClass : most
  );
};

/** What the player picked, unless they have no such games. */
export const pickTimeClass = (
  games: GameRecord[],
  wanted?: TimeClass | null
): TimeClass =>
  wanted && games.some(({ timeClass }) => timeClass === wanted)
    ? wanted
    : getMainTimeClass(games);

/** `checked` is one time class, oldest first. */
const getPatterns = (
  checked: CheckedGame[],
  played: number,
  solved?: SolvedMoments
): HomePatterns => {
  const last = checked.slice(-LAST_GAMES);

  return {
    coverage: {
      checked: checked.length,
      played,
      since: checked[0].game.endedAt,
    },
    headline: getHeadline(last),
    lastGames: getLastGames(last),
    movesToPractise: getMovesToPractise(last),
    flow: getFlow(checked),
    stages: getStages(checked),
    openings: getOpenings(checked),
    middlegameCauses: getMiddlegameCauses(checked),
    endgames: (["better", "level", "worse", "no-endgame"] as const).map(
      (intoEndgame) => ({
        intoEndgame,
        ...getRecord(
          checked.filter((item) => item.measures.intoEndgame === intoEndgame)
        ),
      })
    ),
    findings: getFindings(checked, solved),
    ratingStep: getRatingStep(last.map(({ game }) => game)),
  };
};

const getSlipMark = ({ outcome, measures }: CheckedGame): SlipMark =>
  measures.highestWinChance >= CLEARLY_AHEAD ? outcome : "never-ahead";

const isSlipped = (item: CheckedGame): boolean =>
  ["draw", "loss"].includes(getSlipMark(item));

const getLastGames = (last: CheckedGame[]): LastGames => {
  const games = last.map((item) => ({
    id: item.game.id,
    mark: getSlipMark(item),
  }));
  const counts = countBy(
    games.map(({ mark }) => mark),
    ["win", "draw", "loss", "never-ahead"]
  );
  return { games, counts, slipped: counts.draw + counts.loss };
};

/** The costliest move of each win that slipped, then the costliest of those. */
const getMovesToPractise = (last: CheckedGame[]): MoveToPractise[] =>
  last
    .filter(isSlipped)
    .flatMap(({ game, measures }) =>
      measures.biggestDrop ? [{ ...measures.biggestDrop, game }] : []
    )
    .sort((a, b) => getDrop(b) - getDrop(a))
    .slice(0, MOVES_TO_PRACTISE)
    .sort((a, b) => a.game.endedAt.localeCompare(b.game.endedAt));

const getFlow = (checked: CheckedGame[]): GameFlow => {
  const starts = ["better", "level", "worse", "over-early"] as const;
  const middles = ["better", "no-endgame", "level", "worse"] as const;
  const ends = ["win", "draw", "loss"] as const;

  const paths = checked.map(({ outcome, measures }) => ({
    start: measures.afterMove10,
    middle: measures.intoEndgame,
    end: outcome,
  }));
  const afterMove10 = countBy(
    paths.map(({ start }) => start),
    starts
  );

  return {
    games: paths.length,
    afterMove10,
    intoEndgame: countBy(
      paths.map(({ middle }) => middle),
      middles
    ),
    result: countBy(
      paths.map(({ end }) => end),
      ends
    ),
    toEndgame: starts.flatMap((from) =>
      middles.flatMap((to) => {
        const games = paths.filter(
          ({ start, middle }) => start === from && middle === to
        ).length;
        return games ? [{ from, to, games }] : [];
      })
    ),
    toResult: middles.flatMap((from) =>
      ends.flatMap((to) => {
        const games = paths.filter(
          ({ middle, end }) => middle === from && end === to
        ).length;
        return games ? [{ from, to, games }] : [];
      })
    ),
    levelOrBetter: {
      games: afterMove10.better + afterMove10.level,
      of: paths.length - afterMove10["over-early"],
    },
    lostInMiddlegame: paths.filter(
      ({ start, middle }) =>
        (start === "better" || start === "level") && middle === "worse"
    ).length,
  };
};

const getStages = (checked: CheckedGame[]): Record<Stage, StageStats> => {
  const count = (stage: Stage) => ({
    blunders: checked
      .flatMap(({ measures }) => measures.blunders)
      .filter((blunder) => blunder.stage === stage).length,
    moves: checked.reduce(
      (sum, { measures }) => sum + measures.movesByStage[stage],
      0
    ),
  });
  const stages = {
    opening: count("opening"),
    middlegame: count("middlegame"),
    endgame: count("endgame"),
  };

  const weakest = (["opening", "middlegame", "endgame"] as const)
    .filter((stage) => stages[stage].blunders)
    .sort(
      (a, b) =>
        getBlunderRate(stages[b]) - getBlunderRate(stages[a]) ||
        stages[b].blunders - stages[a].blunders
    )[0];
  const addTag = (stage: Stage): StageStats => ({
    ...stages[stage],
    tag: stage === weakest ? "work-here" : "holding-up",
  });

  return {
    opening: addTag("opening"),
    middlegame: addTag("middlegame"),
    endgame: addTag("endgame"),
  };
};

/** Per 100 of the player's own moves: stages differ in length. */
export const getBlunderRate = (stage: {
  blunders: number;
  moves: number;
}): number => (stage.moves ? (100 * stage.blunders) / stage.moves : 0);

/**
 * With many games, two wins out of two say nothing: an opening has to be one in
 * this many of the games.
 */
const OPENING_SHARE = 40;

/** The three best openings and the worst, of those played often enough. */
const getOpenings = (checked: CheckedGame[]): HomePatterns["openings"] => {
  const groups = new Map<string, CheckedGame[]>();
  for (const item of checked) {
    if (!item.game.opening) continue;
    const key = `${item.game.userSide} ${getShortName(item.game.opening.family)}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  const often = [...groups.values()]
    .filter((group) => group.length > 1)
    .sort((a, b) => b.length - a.length);
  const rows = often
    .filter(
      (group, index) =>
        index < OPENING_ROWS || group.length >= checked.length / OPENING_SHARE
    )
    .map((group) => ({
      opening: getShortName(group[0].game.opening?.family ?? ""),
      side: group[0].game.userSide ?? "white",
      ...getRecord(group),
      accuracy: getMean(group.map(({ measures }) => measures.accuracy)),
    }))
    .sort(
      (a, b) => b.won / b.games - a.won / a.games || b.accuracy - a.accuracy
    );
  const shown =
    rows.length > OPENING_ROWS
      ? [...rows.slice(0, OPENING_ROWS - 1), rows[rows.length - 1]]
      : rows;

  return shown.map(({ opening, side, won, games }) => ({
    opening,
    side,
    won,
    games,
  }));
};

const getMiddlegameCauses = (
  checked: CheckedGame[]
): HomePatterns["middlegameCauses"] => {
  const causes: BlunderCause[] = [
    "left-something-to-take",
    "weakened-position",
    "walked-into-tactic",
    "missed-winning-material",
  ];
  const counts = countBy(
    checked
      .flatMap(({ measures }) => measures.blunders)
      .filter(({ stage }) => stage === "middlegame")
      .map(({ cause }) => cause),
    causes
  );
  return causes
    .map((cause) => ({ cause, count: counts[cause] }))
    .sort((a, b) => b.count - a.count);
};

const getRecord = (games: CheckedGame[]) => ({
  won: games.filter(({ outcome }) => outcome === "win").length,
  games: games.length,
});

const getMean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const countBy = <T extends string>(
  values: T[],
  options: readonly T[]
): Record<T, number> =>
  Object.fromEntries(
    options.map((option) => [
      option,
      values.filter((value) => value === option).length,
    ])
  ) as Record<T, number>;
