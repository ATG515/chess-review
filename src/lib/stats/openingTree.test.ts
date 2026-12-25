import { describe, expect, it } from "vitest";
import {
  buildOpeningTree,
  type OpeningNode,
  type OpeningStart,
} from "./openingTree";
import { findTrail } from "./tree";

const repeat = <T>(count: number, create: (index: number) => T): T[] =>
  Array.from({ length: count }, (_, index) => create(index));

const createStart = (
  moves: string,
  name?: string,
  change: Partial<OpeningStart> = {}
): OpeningStart => ({
  side: "black",
  standing: "level",
  game: {
    id: "chesscom:1",
    moves: moves.split(" "),
    opening: name ? { name, family: name.split(":")[0] } : undefined,
  },
  ...change,
});

const namesOf = ({ children }: OpeningNode) =>
  children.map(({ name, kind, games }) => [name || kind, games]);

describe("buildOpeningTree", () => {
  it("goes from the first move to the opening to the variation", () => {
    const tree = buildOpeningTree(
      [
        ...repeat(3, () =>
          createStart("e4 c6 d4", "Caro-Kann Defense: Exchange Variation")
        ),
        ...repeat(2, () =>
          createStart("e4 c6 d4", "Caro-Kann Defense: Advance Variation")
        ),
        createStart("d4 c6 c4", "Slav Defense"),
        createStart("e4 g6 d4", "Modern Defense"),
        createStart("e4 e5", "King’s Pawn Opening", { side: "white" }),
      ],
      "black"
    );
    expect(tree.games).toBe(7);
    expect(namesOf(tree)).toEqual([
      ["1…c6", 6],
      ["1…g6", 1],
    ]);
    expect(namesOf(tree.children[0])).toEqual([
      ["Caro-Kann", 5],
      ["Slav", 1],
    ]);
    expect(namesOf(tree.children[0].children[0])).toEqual([
      ["Exchange", 3],
      ["Advance", 2],
    ]);
    expect(tree.children[1].children).toEqual([]);
  });

  it("counts how the games stood, on every layer", () => {
    const tree = buildOpeningTree(
      [
        createStart("e4 c6", undefined, { standing: "better" }),
        createStart("e4 c6", undefined, { standing: "worse" }),
        createStart("e4 c6", undefined, { standing: "worse" }),
      ],
      "black"
    );
    const standings = { better: 1, level: 0, worse: 2 };
    expect(tree.standings).toEqual(standings);
    expect(tree.children[0].standings).toEqual(standings);
  });

  it("puts only the rarest together, and opens those too", () => {
    const tree = buildOpeningTree(
      ["a6", "b6", "c5", "c6", "d5", "d6", "e5", "g6"].flatMap((move, index) =>
        repeat(8 - index, () => createStart(`e4 ${move}`))
      ),
      "black"
    );
    expect(namesOf(tree)).toEqual([
      ["1…a6", 8],
      ["1…b6", 7],
      ["1…c5", 6],
      ["1…c6", 5],
      ["1…d5", 4],
      ["other", 6],
    ]);
    expect(namesOf(tree.children[5])).toEqual([
      ["1…d6", 3],
      ["1…e5", 2],
      ["1…g6", 1],
    ]);
  });

  it("skips a layer with one thing in it", () => {
    const tree = buildOpeningTree(
      ["Exchange", "Exchange", "Exchange", "Advance", "Advance"].map((name) =>
        createStart("e4 c6", `Caro-Kann Defense: ${name} Variation`)
      ),
      "black"
    );
    expect(namesOf(tree.children[0])).toEqual([
      ["Exchange", 3],
      ["Advance", 2],
    ]);
  });

  it("calls games without a variation by where they part", () => {
    const tree = buildOpeningTree(
      ["d3 dxe4", "d3 Nf6", "e5 c5", "e5 Bf5", "Nf3 dxe4"].map((moves) =>
        createStart(`e4 d5 ${moves}`, "Scandinavian Defense")
      ),
      "black"
    );
    expect(namesOf(tree.children[0])).toEqual([
      ["2 d3", 2],
      ["2 e5", 2],
      ["2 Nf3", 1],
    ]);
  });
});

describe("findTrail", () => {
  const tree = buildOpeningTree(
    ["Exchange", "Exchange", "Advance", "Advance", "Advance"].map((name) =>
      createStart("e4 c6", `Caro-Kann Defense: ${name} Variation`)
    ),
    "black"
  );
  const pathTo = (path?: string) => findTrail(tree, path).map(({ id }) => id);

  it("follows a path, as far as it exists", () => {
    expect(pathTo("1…c6/Advance")).toEqual(["black", "1…c6", "Advance"]);
    expect(pathTo("1…c6/gone/Advance")).toEqual(["black", "1…c6"]);
    expect(pathTo(undefined)).toEqual(["black"]);
  });
});

describe("the moves most of its games share", () => {
  const build = (...games: string[]) =>
    buildOpeningTree(
      games.map((moves) => createStart(moves)),
      "black"
    );

  it("stops where the games part", () => {
    const tree = build("e4 d5 exd5 Qxd5", "e4 d5 exd5 Nf6");
    expect(tree.line).toEqual(["e4", "d5", "exd5"]);
    expect(tree.onlyGame).toBeUndefined();
  });

  it("follows the larger half", () => {
    const tree = build("e4 g6 d4", "e4 g6 d4", "d4 g6 c4");
    expect(tree.line).toEqual(["e4", "g6", "d4"]);
  });

  it("always has the first move of each side", () => {
    expect(build("e4 g6 d4", "d4 g6 c4").line).toEqual(["e4", "g6"]);
  });

  it("stops where the shorter game ends", () => {
    expect(build("e4 d5 exd5", "e4 d5").line).toEqual(["e4", "d5"]);
  });

  it("follows a single game to move 10", () => {
    const tree = build(repeat(30, () => "e4").join(" "));
    expect(tree.line).toHaveLength(20);
    expect(tree.onlyGame).toBe("chesscom:1");
  });

  it("is unknown for a game from another position", () => {
    const start = createStart("e4 d5");
    start.game = { ...start.game, startFen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1" };
    expect(buildOpeningTree([start], "black").line).toBeUndefined();
  });
});
