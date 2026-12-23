import { expect, it } from "vitest";
import {
  addToPath,
  boardOfGame,
  type Path,
  type Played,
  type ReviewAction,
  reviewReducer,
  START,
  type Tried,
} from "./reviewState";

const run = (...actions: ReviewAction[]) =>
  actions.reduce(reviewReducer, { ...START, ply: 37 });

const tried: Tried = { uci: "h2h3", san: "h3", fen: "", from: "h2", to: "h3" };

it("plays a line to its end, then stops", () => {
  const open: ReviewAction = { type: "openLine", index: 0, base: 37 };
  const tick: ReviewAction = { type: "tick", length: 3 };
  expect(run(open, tick).mode).toMatchObject({ step: 1, playing: true });
  expect(run(open, tick, tick, tick).mode).toMatchObject({
    step: 2,
    playing: false,
  });
  expect(
    run(open, tick, tick, { type: "playPause", length: 3 }).mode
  ).toMatchObject({ step: 0, playing: true });
});

it("stops playing when stepping by hand", () => {
  const { mode } = run(
    { type: "openLine", index: 1, base: 37 },
    { type: "lineStep", step: 4 }
  );
  expect(mode).toMatchObject({ index: 1, step: 4, playing: false });
});

it("ignores a verdict on a move that was taken back", () => {
  const verdict = { ...tried, failed: true };
  expect(
    run(
      { type: "try" },
      { type: "tried", tried },
      { type: "try" },
      {
        type: "tried",
        tried: verdict,
      }
    ).mode
  ).toEqual({ kind: "try" });
});

it("opens at the start, and shows the analysis once you step", () => {
  expect(START).toMatchObject({ ply: 0, tab: "overview" });
  expect(reviewReducer(START, { type: "goTo", ply: 1 })).toMatchObject({
    ply: 1,
    tab: "analysis",
  });
});

it("goes back to the move it left", () => {
  expect(run({ type: "try" }, { type: "backToGame" })).toMatchObject({
    ply: 37,
    mode: { kind: "game" },
  });
});

const move = (uci: string): Played => ({ ...tried, uci });
const path: Path = {
  base: 37,
  moves: [move("e2e4"), move("e7e5"), move("g1f3")],
  step: 1,
};

it("follows your own moves, and starts a new branch at a different one", () => {
  expect(addToPath(path, move("e7e5"))).toEqual({ ...path, step: 2 });
  const branch = addToPath(path, move("c7c5"));
  expect(branch.moves.map(({ uci }) => uci)).toEqual(["e2e4", "c7c5"]);
  expect(branch.step).toBe(2);
});

it("closes a line that started from your own moves back onto them", () => {
  const { mode } = run(
    { type: "explore", path },
    { type: "openLine", index: 0, base: 37, path },
    { type: "closeLine" }
  );
  expect(mode).toEqual({ kind: "explore", path });
});

it("knows which board of the game was left", () => {
  expect(boardOfGame(run({ type: "try" }))).toBe(36);
  expect(boardOfGame(run({ type: "openLine", index: 0, base: 36 }))).toBe(36);
  expect(boardOfGame(run({ type: "explore", path }))).toBe(37);
});

it("keeps your own lines, and adds to the one you are in", () => {
  const start = (...ucis: string[]): ReviewAction => ({
    type: "explore",
    path: { base: 37, moves: ucis.map(move), step: ucis.length },
  });
  const linesAfter = (...actions: ReviewAction[]) =>
    run(...actions).sideLines.map(({ moves }) =>
      moves.map(({ uci }) => uci).join(" ")
    );
  expect(linesAfter(start("e2e4"), start("e2e4", "e7e5"))).toEqual([
    "e2e4 e7e5",
  ]);
  // Another move from the middle of a line leaves that line as it was.
  expect(
    linesAfter(start("e2e4", "e7e5"), start("e2e4", "c7c5"), {
      type: "goTo",
      ply: 3,
    })
  ).toEqual(["e2e4 e7e5", "e2e4 c7c5"]);
  // Playing its first move again finds the whole line.
  const again = run(start("e2e4", "e7e5"), start("e2e4"));
  expect(again.sideLines).toHaveLength(1);
  expect(again.mode).toMatchObject({ path: { step: 1 } });
  const [line] = again.sideLines;
  expect(reviewReducer(again, { type: "removeSideLine", line })).toMatchObject({
    sideLines: [],
    ply: 37,
    mode: { kind: "game" },
  });
});

it("puts a key moment on the board and stays with the list", () => {
  const list: ReviewAction = { type: "tab", tab: "moments" };
  const opened = run(list, { type: "try" }, list, { type: "moment", ply: 12 });
  expect(opened).toMatchObject({
    tab: "moments",
    moment: 12,
    ply: 12,
    mode: { kind: "game" },
  });
  const closed = reviewReducer(opened, { type: "moment" });
  expect(closed).toMatchObject({ tab: "moments", moment: undefined, ply: 12 });
});

it("puts a counted move on the board and stays on the overview", () => {
  const overview: ReviewAction = { type: "tab", tab: "overview" };
  expect(
    run({ type: "try" }, overview, { type: "show", ply: 9 })
  ).toMatchObject({ tab: "overview", ply: 9, mode: { kind: "game" } });
});
