import { describe, expect, it, vi } from "vitest";
import { createChessComApi } from "./chessCom";
import { createGameLoader, GamesCursor } from "./index";
import { createLichessApi } from "./lichess";
import { readChessComOpening } from "./openingName";
import { readPgn } from "./pgn";
import { createSiteClient } from "./siteClient";
import { mapInPieces } from "./smooth";

type Answer = unknown | (() => Response);

/** A chess site that gives fixed answers, and a clock that we move. */
const setUp = (answers: Record<string, Answer>) => {
  const clock = { now: Date.UTC(2026, 11, 22) };
  const fetchFn = vi.fn(async (url: string | URL | Request) => {
    const answer = answers[String(url).split("?")[0]];
    if (typeof answer === "function") return answer() as Response;
    return answer === undefined
      ? new Response("{}", { status: 404 })
      : new Response(
          typeof answer === "string" ? answer : JSON.stringify(answer)
        );
  });
  const options = { fetch: fetchFn as typeof fetch, now: () => clock.now };
  const loader = createGameLoader({
    chesscom: createChessComApi(createSiteClient(options), options.now),
    lichess: createLichessApi(createSiteClient(options)),
  });
  return { ...loader, fetchFn, clock, answers };
};

const CHESSCOM = "https://api.chess.com/pub/player/ann";
const chessComGame = (id: number, day: number, extra = {}) => ({
  url: `https://www.chess.com/game/live/${id}`,
  pgn: '[White "Ann"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:55]} 2. Nf3 1-0',
  fen: "final",
  time_control: "600",
  end_time: Date.UTC(2026, 11, day) / 1000,
  rated: true,
  time_class: "rapid",
  rules: "chess",
  white: { username: "Ann", rating: 1010, result: "win" },
  black: { username: "Bob", rating: 990, result: "abandoned" },
  eco: "https://www.chess.com/openings/Kings-Pawn-Opening-1...e5",
  ...extra,
});
const chessComAnswers = (): Record<string, Answer> => ({
  [CHESSCOM]: { username: "ann", url: "https://www.chess.com/member/Ann" },
  [`${CHESSCOM}/stats`]: {
    chess_rapid: { last: { rating: 1010, date: 1000 } },
  },
  [`${CHESSCOM}/games/archives`]: {
    archives: [`${CHESSCOM}/games/2026/11`, `${CHESSCOM}/games/2026/12`],
  },
  [`${CHESSCOM}/games/2026/12`]: {
    games: [chessComGame(1, 2), chessComGame(2, 3)],
  },
  [`${CHESSCOM}/games/2026/11`]: { games: [chessComGame(3, 1)] },
});

const findAnn = async (site: ReturnType<typeof setUp>) => {
  const found = await site.findPlayer("chesscom", "ann");
  if (found.status !== "found") throw new Error(found.status);
  return found;
};

describe("finding a player", () => {
  it("returns the player with their own spelling and ratings", async () => {
    const { player } = await findAnn(setUp(chessComAnswers()));

    expect(player.username).toBe("Ann");
    expect(player.ratings.rapid).toEqual({
      rating: 1010,
      lastPlayedAt: "1970-01-01T00:16:40.000Z",
    });
  });

  it("says when nobody has this name", async () => {
    const site = setUp({});
    expect(await site.findPlayer("chesscom", "nobody")).toEqual({
      status: "not-found",
    });
    expect(await site.findPlayer("lichess", "nobody")).toEqual({
      status: "not-found",
    });
  });

  it("sends nothing for a name that can't exist", async () => {
    const site = setUp({});
    expect((await site.findPlayer("chesscom", "a/../b")).status).toBe(
      "not-found"
    );
    expect(site.fetchFn).not.toHaveBeenCalled();
  });

  it("says when a player has no games yet", async () => {
    const site = setUp({
      ...chessComAnswers(),
      [`${CHESSCOM}/games/archives`]: { archives: [] },
      "https://lichess.org/api/user/ann": {
        username: "Ann",
        count: { all: 0 },
      },
    });
    expect((await site.findPlayer("chesscom", "ann")).status).toBe("no-games");
    expect((await site.findPlayer("lichess", "ann")).status).toBe("no-games");
  });
});

describe("loading games from Chess.com", () => {
  it("reads a game from the player's side", async () => {
    const site = setUp(chessComAnswers());
    const { player, start } = await findAnn(site);
    const { games } = await site.loadGames(player, start, { minGames: 1 });

    expect(games.map((game) => game.id)).toEqual(["chesscom:2", "chesscom:1"]);
    expect(games[0]).toMatchObject({
      account: { site: "chesscom", username: "Ann" },
      userSide: "white",
      black: { name: "Bob", rating: 990 },
      winner: "white",
      ending: "abandoned",
      endedAt: "2026-12-03T00:00:00.000Z",
      timeClass: "rapid",
      timeControl: "600",
      opening: { name: "King’s Pawn Opening", family: "King’s Pawn Opening" },
      moves: ["e4", "e5", "Nf3"],
      clocks: undefined,
      finalFen: "final",
    });
  });

  it("goes back in time only as far as needed, and can carry on", async () => {
    const site = setUp(chessComAnswers());
    const { player, start } = await findAnn(site);
    const first = await site.loadGames(player, start, { minGames: 2 });
    const second = await site.loadGames(player, first.next as GamesCursor);

    expect(first.games).toHaveLength(2);
    expect(second.games).toHaveLength(1);
    expect(second.next).toBeNull();
  });

  it("only returns new games when asked for those", async () => {
    const site = setUp(chessComAnswers());
    const { player, start } = await findAnn(site);
    const { games } = await site.loadGames(player, start, {
      since: "2026-12-02T00:00:00.000Z",
    });

    expect(games.map((game) => game.id)).toEqual(["chesscom:2"]);
    expect(site.fetchFn).toHaveBeenCalledTimes(4);
  });

  describe("when Chess.com hands out an old list", () => {
    const listed = (body: string, time: string) => () =>
      new Response(body, {
        headers: { "last-modified": `Tuesday, 22-Dec-2026 ${time} GMT+0000` },
      });
    const endedAt = Date.UTC(2026, 11, 21, 23, 30) / 1000;
    const pgn = `[Event "Live Chess"]
[White "Bob"]
[Black "Ann"]
[EndDate "2026.12.21"]
[EndTime "23:30:00"]
[Link "https://www.chess.com/game/live/100ca685-febb"]

1. e4 e5 1-0

[Event "Live Chess"]
[White "Ann"]
[Black "Bob"]
[EndDate "2026.12.03"]
[EndTime "00:00:00"]

1. e4 e5 1-0
`;
    const month = `${CHESSCOM}/games/2026/12`;
    const bobs = `${CHESSCOM.replace(/ann$/, "bob")}/games/2026/12`;
    const answers = () => {
      const all = chessComAnswers();
      return {
        ...all,
        [month]: listed(
          JSON.stringify((all as Record<string, unknown>)[month]),
          "00:00:00"
        ),
        [`${month}/pgn`]: listed(pgn, "00:09:00"),
        [bobs]: { games: [chessComGame(9, 21, { end_time: endedAt })] },
      };
    };
    const update = async (
      all: Record<string, Answer>,
      timeControls: string[] = [],
      known: string[] = []
    ) => {
      const site = setUp(all);
      site.clock.now = Date.UTC(2026, 11, 22, 0, 10);
      const { player, start } = await findAnn(site);
      const result = await site.loadGames(player, start, {
        since: "2026-12-03T00:00:00.000Z",
        lookFurther: { known: new Set(known), timeControls },
      });
      return { ...result, fetchFn: site.fetchFn };
    };

    it("finds the latest game in the opponent's list", async () => {
      const { status, games, listedAt } = await update(answers());
      expect(status).toBe("loaded");
      expect(games.map((game) => game.id)).toEqual(["chesscom:9"]);
      expect(games[0].account?.username).toBe("Ann");
      expect(listedAt).toBe("2026-12-22T00:09:00.000Z");
    });

    it("doesn't claim a newer list when the game can't be found", async () => {
      const { games, listedAt } = await update({
        ...answers(),
        [bobs]: { games: [] },
      });
      expect(games).toEqual([]);
      expect(listedAt).toBe("2026-12-22T00:00:00.000Z");
    });

    it("keeps the answer it has when asking further fails", async () => {
      const { status, games } = await update({
        ...answers(),
        [`${month}/pgn`]: () => new Response("", { status: 429 }),
      });
      expect(status).toBe("loaded");
      expect(games).toEqual([]);
    });

    describe("and an old text too", () => {
      const live = (base: number, extra: number) =>
        `${CHESSCOM}/games/live/${base}/${extra}`;
      const old = () => ({
        ...answers(),
        [`${month}/pgn`]: listed("", "00:00:00"),
        [live(300, 3)]: {
          games: [chessComGame(9, 21, { end_time: endedAt })],
        },
        [live(600, 0)]: {
          games: [chessComGame(10, 21), chessComGame(1, 2)],
        },
      });
      const asked = (fetchFn: ReturnType<typeof setUp>["fetchFn"]) =>
        fetchFn.mock.calls
          .map(([url]) => String(url))
          .filter((url) => url.includes("/live/"));

      it("looks in the list of a time control", async () => {
        const { games, fetchFn } = await update(old(), ["300+3", "600"]);
        expect(games.map((game) => game.id)).toEqual(["chesscom:9"]);
        expect(asked(fetchFn)).toEqual([live(300, 3)]);
      });

      it("goes on to the next when that has nothing new", async () => {
        const { games, fetchFn } = await update(
          old(),
          ["300+3", "1/86400", "600"],
          [new Date(endedAt * 1000).toISOString()]
        );
        expect(games.map((game) => game.id)).toEqual(["chesscom:10"]);
        expect(asked(fetchFn)).toEqual([live(300, 3), live(600, 0)]);
      });

      it("leaves them alone in a quiet update", async () => {
        expect(asked((await update(old())).fetchFn)).toEqual([]);
      });
    });

    it("asks no further when the list is new", async () => {
      const { fetchFn } = await update({
        ...answers(),
        [month]: listed('{"games":[]}', "00:09:30"),
      });
      expect(fetchFn.mock.calls.map(([url]) => String(url))).not.toContain(
        `${month}/pgn`
      );
    });
  });

  it("leaves out chess variants, and tells draws from losses", async () => {
    const drawn = {
      white: { username: "Ann", rating: 1010, result: "repetition" },
      black: { username: "Bob", rating: 990, result: "repetition" },
    };
    const site = setUp({
      ...chessComAnswers(),
      [`${CHESSCOM}/games/2026/12`]: {
        games: [
          chessComGame(1, 2, { rules: "chess960" }),
          chessComGame(2, 3, drawn),
        ],
      },
    });
    const { player, start } = await findAnn(site);
    const { games } = await site.loadGames(player, start, { minGames: 1 });

    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({ winner: "draw", ending: "repetition" });
  });
});

describe("when a site doesn't answer", () => {
  const refuse =
    (status: number, headers = {}) =>
    () =>
      new Response("", { status, headers });

  it("keeps the games it has, waits, then carries on", async () => {
    const site = setUp(chessComAnswers());
    const { player, start } = await findAnn(site);
    const november = `${CHESSCOM}/games/2026/11`;
    const games = site.answers[november];
    site.answers[november] = refuse(429);

    const stopped = await site.loadGames(player, start);
    if (stopped.status !== "not-answering") throw new Error(stopped.status);
    expect(stopped.games).toHaveLength(2);
    expect(stopped.retryAt).toBe(site.clock.now + 60_000);

    // Too early: nothing is sent.
    const requests = site.fetchFn.mock.calls.length;
    const next = stopped.next as GamesCursor;
    expect((await site.loadGames(player, next)).status).toBe("not-answering");
    expect(site.fetchFn).toHaveBeenCalledTimes(requests);

    site.clock.now = stopped.retryAt;
    site.answers[november] = games;
    const resumed = await site.loadGames(player, next);
    expect(resumed.status).toBe("loaded");
    expect(resumed.games).toHaveLength(1);
  });

  it("waits longer each time it is refused again", async () => {
    const site = setUp({ [CHESSCOM]: refuse(403) });
    const waits: number[] = [];
    for (let i = 0; i < 7; i++) {
      const result = await site.findPlayer("chesscom", "ann");
      if (result.status !== "not-answering") throw new Error(result.status);
      waits.push((result.retryAt - site.clock.now) / 60_000);
      site.clock.now = result.retryAt;
    }
    expect(waits).toEqual([1, 2, 4, 8, 16, 30, 30]);
  });

  it("waits as long as the site asks", async () => {
    const site = setUp({ [CHESSCOM]: refuse(429, { "retry-after": "600" }) });
    expect(await site.findPlayer("chesscom", "ann")).toEqual({
      status: "not-answering",
      retryAt: site.clock.now + 600_000,
    });
  });

  it.each([
    ["is down", refuse(503)],
    ["sends something unreadable", "<html>"],
    [
      "can't be reached",
      () => {
        throw new TypeError("Failed to fetch");
      },
    ],
  ])("copes when it %s", async (_, answer) => {
    const site = setUp({ [CHESSCOM]: answer });
    expect((await site.findPlayer("chesscom", "ann")).status).toBe(
      "not-answering"
    );
  });

  it("doesn't blame the site when the person leaves", async () => {
    const site = setUp(chessComAnswers());
    const signal = AbortSignal.abort();
    await expect(
      site.findPlayer("chesscom", "ann", signal)
    ).rejects.toMatchObject({ name: "AbortError" });
    expect((await site.findPlayer("chesscom", "ann")).status).toBe("found");
  });
});

it("never sends two requests at once, and says who is asking", async () => {
  let open = 0;
  let mostOpen = 0;
  const headers: HeadersInit[] = [];
  const client = createSiteClient({
    fetch: async (_, init) => {
      headers.push(init?.headers ?? {});
      mostOpen = Math.max(mostOpen, ++open);
      await new Promise((resolve) => setTimeout(resolve, 5));
      open--;
      return new Response("{}");
    },
  });
  const read = (res: Response) => res.json();
  await Promise.all(
    [1, 2, 3].map((n) => client.get(`https://x/${n}`, { read }))
  );

  expect(mostOpen).toBe(1);
  expect(new Headers(headers[0]).get("user-agent")).toBe(
    "ChessReview (contact: chessreview.contact@gmail.com)"
  );
});

describe("loading games from Lichess", () => {
  const lichessGame = (id: string, extra = {}) => ({
    id,
    variant: "standard",
    speed: "blitz",
    rated: true,
    status: "outoftime",
    createdAt: 1000,
    lastMoveAt: 2000,
    winner: "white",
    players: {
      white: { user: { name: "Bob" }, rating: 1500, ratingDiff: 6 },
      black: { user: { name: "Ann" }, rating: 1490, ratingDiff: -6 },
    },
    opening: { eco: "B90", name: "Sicilian Defense: Najdorf Variation" },
    clock: { initial: 180, increment: 2 },
    lastFen: "final",
    pgn: "1. e4 c5 1-0",
    ...extra,
  });
  const load = async (...games: object[]) => {
    const site = setUp({
      "https://lichess.org/api/user/ann": {
        username: "Ann",
        count: { all: 9 },
      },
      "https://lichess.org/api/games/user/Ann": games
        .map((game) => JSON.stringify(game))
        .join("\n"),
    });
    const found = await site.findPlayer("lichess", "ann");
    if (found.status !== "found") throw new Error(found.status);
    const onProgress = vi.fn();
    const result = await site.loadGames(found.player, found.start, {
      onProgress,
    });
    return { ...result, onProgress };
  };

  it("reads a game from the player's side", async () => {
    const { games, next, onProgress } = await load(
      lichessGame("a"),
      lichessGame("b", { status: "aborted" })
    );
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({
      id: "lichess:a",
      userSide: "black",
      black: { rating: 1490, ratingAfter: 1484 },
      winner: "white",
      ending: "time",
      timeControl: "180+2",
      opening: {
        eco: "B90",
        name: "Sicilian Defense: Najdorf Variation",
        family: "Sicilian Defense",
      },
      finalFen: "final",
    });
    expect(next).toBeNull();
    expect(onProgress).toHaveBeenCalledWith(1);
  });

  it("doesn't mistake being turned away for having no games", async () => {
    const site = setUp({
      "https://lichess.org/api/user/ann": {
        username: "Ann",
        count: { all: 9 },
      },
    });
    const found = await site.findPlayer("lichess", "ann");
    if (found.status !== "found") throw new Error(found.status);
    const result = await site.loadGames(found.player, found.start);
    expect(result.status).toBe("not-answering");
  });

  it("finds out why a game was drawn", async () => {
    const { games } = await load(
      lichessGame("a", {
        status: "draw",
        winner: undefined,
        pgn: "1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 1/2-1/2",
      })
    );
    expect(games[0]).toMatchObject({ winner: "draw", ending: "repetition" });
  });
});

describe("reading names and moves", () => {
  it.each([
    [
      "Caro-Kann-Defense-Spike-Variation-2...d5",
      "Caro-Kann Defense: Spike Variation",
      "Caro-Kann Defense",
    ],
    [
      "Nimzowitsch-Larsen-Attack-Classical-Variation-2.e3",
      "Nimzowitsch-Larsen Attack: Classical Variation",
      "Nimzowitsch-Larsen Attack",
    ],
    ["Modern-Defense-with-1-e4-2.Bc4", "Modern Defense", "Modern Defense"],
    [
      "Queens-Gambit-Accepted-Central-Variation",
      "Queen’s Gambit Accepted: Central Variation",
      "Queen’s Gambit Accepted",
    ],
    [
      "Giuoco-Piano-Game-Giuoco-Pianissimo-Variation",
      "Giuoco Piano Game: Giuoco Pianissimo Variation",
      "Giuoco Pianissimo",
    ],
    [
      "Van-t-Kruijs-Opening-1...e5",
      "Van ’t Kruijs Opening",
      "Van ’t Kruijs Opening",
    ],
  ])("reads %s", (slug, name, family) => {
    const url = `https://www.chess.com/openings/${slug}`;
    expect(readChessComOpening(url, "B12")).toEqual({
      eco: "B12",
      name,
      family,
    });
  });

  it("reads moves, and clocks when every move has one", () => {
    expect(
      readPgn(
        '[White "Ann"]\n\n1. e4! {[%clk 0:09:58.3]} 1... O-O# {[%clk 1:00:05]} 0-1'
      )
    ).toEqual({ moves: ["e4", "O-O#"], clocks: [598.3, 3605] });
    expect(readPgn("1. e4 e5 {[%clk 0:01:00]} *").clocks).toBeUndefined();
    expect(readPgn('[Result "*"]\n\n*').moves).toEqual([]);
  });

  it("lets the page draw during long work", async () => {
    let drawn = false;
    setTimeout(() => (drawn = true));
    const results = await mapInPieces([1, 2, 3], (n) => {
      const end = performance.now() + 5;
      while (performance.now() < end);
      return n === 2 ? undefined : { n, drawn };
    });
    expect(results).toEqual([
      { n: 1, drawn: false },
      { n: 3, drawn: true },
    ]);
  });
});
