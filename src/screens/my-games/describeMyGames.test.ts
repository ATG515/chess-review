import { describe, expect, it } from "vitest";
import type { GameId, GameRecord } from "@/core";
import { describeMyGames, type MyGamesInput } from "./describeMyGames";
import { readFilters, toQuery } from "./filters";

const NOW = new Date(2026, 11, 22, 12);

const createGame = (
  id: number,
  day: number,
  change: Partial<GameRecord> = {}
): GameRecord => ({
  id: `chesscom:${id}`,
  source: "chesscom",
  userSide: "white",
  white: { name: "Ann", rating: 1000 },
  black: { name: `Rival${id}`, rating: 990 },
  winner: "white",
  ending: "resignation",
  endedAt: new Date(2026, 11, day, 21, 30 + id).toISOString(),
  timeClass: "rapid",
  timeControl: "600",
  rated: true,
  opening: { name: "Caro-Kann Defense", family: "Caro-Kann Defense" },
  moves: Array<string>(45).fill("e4"),
  finalFen: "",
  pgn: "",
  ...change,
});

const GAMES = [
  createGame(1, 21),
  createGame(2, 21, { winner: "black", timeClass: "blitz" }),
  createGame(3, 19, {
    userSide: "black",
    white: { name: "Bo", rating: 1200 },
    black: { name: "Ann" },
    winner: "black",
    opening: { name: "Scandinavian Defense", family: "Scandinavian Defense" },
  }),
];

const describeWith = (change: Partial<MyGamesInput> = {}) =>
  describeMyGames({
    games: GAMES,
    accuracies: new Map<GameId, number>([["chesscom:3", 82]]),
    accounts: [{ site: "chesscom", username: "Ann" }],
    filters: { tab: "all" },
    now: NOW,
    ...change,
  });

describe("describeMyGames", () => {
  it("groups every game by day", () => {
    const view = describeWith();
    expect(view).toMatchObject({
      month: "all",
      monthLabel: "All months",
      shortMonthLabel: "All months",
      form: { won: 2, drawn: 0, lost: 1, recent: ["win", "win", "loss"] },
      groups: [
        { title: "Yesterday", note: "2 games" },
        { title: "19 Dec", note: "1 game" },
      ],
    });
    expect(view.tabs.map(({ count }) => count)).toEqual([3, 1, 0, 2]);
    expect(view.empty).toBeUndefined();
  });

  it("offers every month with games, however old", () => {
    const games = Array.from({ length: 40 }, (_, i) =>
      createGame(i, 1, { endedAt: new Date(2026, 11 - i, 5).toISOString() })
    );
    const { months } = describeWith({ games });
    expect(months).toHaveLength(41);
    expect(months[0]).toEqual({ value: "all", label: "All months" });
    expect(months[40].label).toBe("September 2023");
  });

  it("lists a pasted game that others played", () => {
    const pasted = createGame(9, 22, {
      id: "pgn:abc",
      source: "pgn",
      userSide: null,
      white: { name: "Carlsen" },
      black: { name: "Caruana" },
    });
    const { groups } = describeWith({ games: [pasted] });
    expect(groups[0].games[0]).toMatchObject({
      opponent: "Carlsen vs. Caruana",
      result: undefined,
      canCheck: false,
    });
    const found = describeWith({
      games: [...GAMES, pasted],
      filters: { tab: "all", search: "caruana" },
    });
    expect(found.groups.flatMap(({ games }) => games)).toHaveLength(1);
  });

  it("tells each game from the player's side", () => {
    const [, { games }] = describeWith().groups;
    expect(games).toMatchObject([
      {
        href: "/games/chesscom%3A3",
        side: "black",
        result: "win",
        accuracy: 82,
        opponent: "Bo",
        opponentRating: 1200,
        timeControl: "Rapid",
        moves: 23,
      },
    ]);
    expect(describeWith().groups[0].games[0].accuracy).toBeUndefined();
  });

  it("counts the games being checked", () => {
    const checking = { checked: 24, toCheck: 37 };
    expect(describeWith({ checking }).groups[0].note).toBe("24 of 37 checked");
    const filters = { tab: "all", outcome: "win" } as const;
    expect(describeWith({ checking, filters }).groups[0].note).toBe("1 game");
  });

  it("puts one opening's games under its name", () => {
    const { groups } = describeWith({
      filters: { tab: "all", search: "scandinavian", outcome: "win" },
    });
    expect(groups).toMatchObject([
      {
        title: "Scandinavian Defense",
        note: "1 game won",
        games: [{ when: "19 Dec" }],
      },
    ]);
  });

  it("names a game against the computer", () => {
    const game = createGame(4, 21, {
      id: "computer:4",
      source: "computer",
      timeClass: "untimed",
      computer: { levelId: "3", approximateRating: 900 },
    });
    expect(describeWith({ games: [game] }).groups[0].games).toMatchObject([
      {
        opponent: "Computer",
        opponentRating: 900,
        isComputer: true,
        timeControl: "No clock",
      },
    ]);
  });

  it("offers the way out when nothing is found", () => {
    const search = describeWith({ filters: { tab: "all", search: "zzz" } });
    expect(search.empty).toMatchObject({
      title: "No games with",
      accent: "zzz.",
      action: { label: "Clear search", filters: { tab: "all" } },
    });
    const drawn = describeWith({ filters: { tab: "all", outcome: "draw" } });
    expect(drawn.empty).toMatchObject({
      title: "No games drawn",
      action: { label: "Show all games" },
    });
    expect(describeWith({ games: [] }).empty).toMatchObject({
      accent: "yet.",
      action: { href: "/play" },
    });
  });

  it("says when older games are still coming", () => {
    const { groups } = describeWith({ loadingOlder: true });
    expect(groups.map(({ note }) => note)).toEqual([
      "Getting your older games",
      "1 game",
    ]);
  });

  it("shows the rating of a kind that wasn't played this month", () => {
    const view = describeWith({
      filters: { tab: "bullet" },
      accounts: [
        {
          site: "chesscom",
          username: "Ann",
          profile: {
            site: "chesscom",
            username: "Ann",
            ratings: {
              bullet: { rating: 504, lastPlayedAt: "2024-07-26T12:00:00Z" },
            },
          },
        },
      ],
    });
    expect(view.rating).toEqual({
      value: 504,
      label: "bullet rating",
      lastPlayed: "Last played in 2024",
    });
    expect(view.empty).toMatchObject({
      title: "No bullet games",
      action: { label: "See blitz games", filters: { tab: "blitz" } },
    });
  });
});

describe("the games of several accounts", () => {
  const ann = { site: "chesscom", username: "Ann" } as const;
  const other = { site: "chesscom", username: "Ann_2" } as const;
  const lichess = { site: "lichess", username: "ann" } as const;
  const namesWith = (accounts: MyGamesInput["accounts"]) =>
    describeWith({
      accounts,
      games: [
        createGame(1, 21, { account: accounts[0] }),
        createGame(2, 21, { account: accounts[1] }),
        createGame(3, 21, { source: "computer" }),
      ],
    }).groups[0].games.map(({ account }) => account);

  it("say who played them, as short as possible", () => {
    // Newest first.
    expect(namesWith([ann, lichess])).toEqual([
      undefined,
      "Lichess",
      "Chess.com",
    ]);
    expect(namesWith([ann, other])).toEqual([undefined, "Ann_2", "Ann"]);
    expect(namesWith([ann])).toEqual([undefined, undefined, undefined]);
  });
});

describe("filters in the address", () => {
  it("come back the same", () => {
    const filters = {
      tab: "blitz",
      outcome: "draw",
      month: "2026-11",
      search: "Bo",
    } as const;
    expect(readFilters(toQuery(filters))).toEqual(filters);
    expect(toQuery({ tab: "all" })).toEqual({});
  });

  it("ignore what they don't know", () => {
    expect(
      readFilters({ time: "chess", result: "won", month: "May", search: [] })
    ).toEqual({ tab: "all" });
  });
});
