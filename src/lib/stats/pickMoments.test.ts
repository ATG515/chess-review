import { describe, expect, it } from "vitest";
import type { MoveInGame } from "./findings";
import { getMomentId, pickMoments } from "./pickMoments";

type Cause = NonNullable<MoveInGame["fault"]>["cause"];

/** One blunder in game `index`, a day before the game above it. */
const createMove = (
  index: number,
  change: Partial<MoveInGame> = {},
  cause: Cause = "walked-into-tactic"
): MoveInGame =>
  ({
    ply: 31,
    fen: `board${index} w - - 0 16`,
    bestMove: "d2d4",
    winChanceBefore: 70,
    winChanceAfter: 30,
    fault: { cause },
    game: {
      id: `chesscom:${index}`,
      timeControl: "600",
      endedAt: "2026-12-01T12:00:00Z",
    },
    ...change,
  }) as MoveInGame;

const idsOf = (moves: MoveInGame[]) => moves.map(({ game }) => game.id);

describe("pickMoments", () => {
  it("takes ten of many, and all of a few", () => {
    const many = Array.from({ length: 164 }, (_, index) => createMove(index));
    expect(pickMoments(many)).toHaveLength(10);
    expect(pickMoments(many, { count: 20 })).toHaveLength(20);
    expect(pickMoments(many.slice(0, 3))).toHaveLength(3);
    expect(pickMoments([])).toEqual([]);
  });

  it("doesn't fill up with weak examples, unless there is little else", () => {
    const weak = Array.from({ length: 6 }, (_, index) =>
      createMove(index, { winChanceAfter: 60 }, "weakened-position")
    );
    const good = [10, 11, 12, 13].map((index) => createMove(index));
    expect(pickMoments([...weak, ...good])).toHaveLength(4);
    expect(pickMoments(weak)).toHaveLength(3);
  });

  it("leaves out moves without a better one", () => {
    expect(pickMoments([createMove(1, { bestMove: undefined })])).toEqual([]);
  });

  it.each<[string, MoveInGame]>([
    ["that decided little", createMove(1, { winChanceAfter: 50 })],
    [
      "after which nothing was lost",
      createMove(1, { winChanceBefore: 100, winChanceAfter: 65 }),
    ],
    [
      "that is hard to see on the board",
      createMove(1, {}, "weakened-position"),
    ],
    ["that the opponent missed too", createMove(1, { wasPunished: false })],
    ["made with no time left", createMove(1, { secondsLeft: 20 })],
    [
      "from long ago",
      createMove(1, {
        game: { ...createMove(1).game, endedAt: "2026-02-01T12:00:00Z" },
      }),
    ],
  ])("puts a move %s last", (_, worse) => {
    expect(idsOf(pickMoments([worse, createMove(2)]))).toEqual([
      "chesscom:2",
      "chesscom:1",
    ]);
  });

  it("shows a repeated mistake once, and first", () => {
    const again = { fen: "same w KQkq - 3 7" };
    const picked = pickMoments([
      createMove(1),
      createMove(2, again),
      createMove(3, { fen: "same w KQkq - 0 9" }),
    ]);
    expect(idsOf(picked)).toEqual(["chesscom:2", "chesscom:1"]);
  });

  it("takes other games and other kinds of mistakes before more of the same", () => {
    const first = createMove(1, { winChanceAfter: 10 });
    const sameGame = createMove(1, {
      ply: 41,
      fen: "later w - -",
      winChanceAfter: 12,
    });
    const sameKind = createMove(2, { winChanceAfter: 28 });
    const otherKind = createMove(
      3,
      { winChanceAfter: 34 },
      "missed-winning-material"
    );
    expect(pickMoments([first, sameGame, sameKind, otherKind])).toEqual([
      first,
      otherKind,
      sameKind,
      sameGame,
    ]);
    expect(
      idsOf(pickMoments([first, sameKind], { avoid: new Set([first.game.id]) }))
    ).toEqual(["chesscom:2", "chesscom:1"]);
  });

  it("keeps what was found before for when nothing else is left", () => {
    const moves = [createMove(1, { winChanceAfter: 5 }), createMove(2)];
    const solved = new Set([getMomentId(moves[0])]);
    expect(idsOf(pickMoments(moves, { solved, count: 1 }))).toEqual([
      "chesscom:2",
    ]);
    expect(pickMoments(moves, { solved })).toHaveLength(2);
  });
});
