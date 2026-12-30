import "fake-indexeddb/auto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ANALYSIS_VERSIONS } from "@/lib/engine/presets";
import { createTestClient } from "../../../supabase/tests/client";
import { createDatabase, Database } from "../../../supabase/tests/database";
import type { AccountService } from "./account";
import { LocalProgress } from "./local";
import { dueAt, readOpenings } from "./openings";
import { Progress, ProgressOptions } from "./progress";
import { SupabaseProgress } from "./remote";
import { makeAnalysis, makeGame } from "./testData";
import type { Account, Json, StoredItem } from "./types";

let db: Database;
let playerId: string;
let devices: { close: () => Promise<void> }[] = [];

beforeAll(async () => void (db = await createDatabase()));
afterAll(() => db.close());

beforeEach(async () => void (playerId = await db.addPlayer()));
afterEach(async () => {
  for (const device of devices) await device.close();
  devices = [];
});

/** One browser, with sign-in replaced and everything else real. */
const createDevice = async () => {
  const local = await LocalProgress.open(crypto.randomUUID());
  let account: Account | undefined;
  let online = true;
  let changed: (account?: Account) => void = () => {};
  const requests: string[] = [];

  const connect = async (): Promise<AccountService> => {
    const signedIn = () => {
      if (!online) throw new Error("Offline");
      return db.player(account?.id ?? "");
    };
    const remote = new SupabaseProgress(
      createTestClient((sql, params) => signedIn()(sql, params))
    );
    return {
      current: async () => account,
      signInWithGoogle: async () => {},
      signOut: async () => {
        account = undefined;
        changed(undefined);
      },
      deleteAccount: async () => {
        await signedIn()("select delete_my_data()");
      },
      exists: async () => {
        if (!online || !account) return true;
        const users = await db.admin(
          "select id from auth.users where id = $1",
          [account.id]
        );
        return users.length > 0;
      },
      onChange: (listener) => {
        changed = listener;
        return () => {};
      },
      progress: new Proxy(remote, {
        get: (target, name: keyof SupabaseProgress) => {
          requests.push(name);
          return target[name].bind(target);
        },
      }),
    };
  };

  const open = (options: ProgressOptions = {}) =>
    new Progress({
      openLocal: async () => local,
      connect,
      hasSignIn: () => account !== undefined,
      ...options,
    });
  const device = {
    local,
    progress: open(),
    requests,
    setOnline: (value: boolean) => void (online = value),
    /** Google sends the player back, which opens the app again. */
    signIn: async (id = playerId) => {
      account = { id };
      device.progress = open();
      await device.progress.start();
      await device.progress.syncNow();
    },
    /** Google sends them back, but Supabase doesn't accept the answer. */
    failSignIn: async () => {
      device.progress = open({
        hasSignIn: () => true,
        isReturning: () => true,
      });
      await device.progress.start();
    },
    /** The sign-in runs out without the player asking. */
    expire: async () => {
      account = undefined;
      changed(undefined);
      await vi.waitFor(() =>
        expect(device.progress.getState().account).toBeUndefined()
      );
    },
    close: async () => {
      account = undefined;
      await device.progress.signOut({ loseUnsaved: true });
      local.close();
    },
  };
  devices.push(device);
  return device;
};

type Device = Awaited<ReturnType<typeof createDevice>>;

const everything = async ({ progress }: Device) => ({
  games: await progress.listGames(),
  quick: await progress.getAnalysis("chesscom:1", "quick"),
  standard: await progress.getAnalysis("chesscom:1", "standard"),
  accounts: await progress.listChessAccounts(),
  practice: await progress.listPractice(),
  sound: await progress.getSetting("sound"),
});

const fill = async ({ progress }: Device) => {
  await progress.saveChessAccount({ site: "chesscom", username: "Anna" });
  await progress.saveGames([
    makeGame("chesscom:1"),
    makeGame("chesscom:2", { endedAt: "2026-12-03T10:00:00Z" }),
  ]);
  await progress.saveAnalysis(makeAnalysis("chesscom:1", "quick"));
  await progress.saveAnalysis(makeAnalysis("chesscom:1", "standard"));
  await progress.savePractice({
    gameId: "chesscom:1",
    ply: 1,
    wrongTries: 2,
    lastTriedAt: "2026-12-22T12:00:00Z",
  });
  await progress.saveSetting("sound", false);
};

const empty = {
  games: [],
  quick: undefined,
  standard: undefined,
  accounts: [],
  practice: [],
  sound: undefined,
};

it("remembers that a move was practised, whatever happens later", async () => {
  const { progress } = await createDevice();
  const move = { gameId: "chesscom:1", ply: 7 } as const;
  await progress.recordPractice({ ...move, wrongTries: 2, outcome: "wrong" });
  const [first] = await progress.listPractice();
  expect(first).toMatchObject({ ...move, wrongTries: 2 });
  expect(first).not.toHaveProperty("solvedAt");
  expect(first).not.toHaveProperty("shownAt");

  await progress.recordPractice({ ...move, outcome: "shown" });
  await progress.recordPractice({ ...move, outcome: "found" });
  await progress.recordPractice({ ...move, outcome: "wrong" });
  expect(await progress.listPractice()).toEqual([
    {
      ...move,
      wrongTries: 2,
      lastTriedAt: expect.any(String) as unknown,
      solvedAt: expect.any(String) as unknown,
      shownAt: expect.any(String) as unknown,
    },
  ]);
});

it("keeps the labels a player corrected, on every device", async () => {
  const phone = await createDevice();
  const laptop = await createDevice();
  const correction = {
    gameId: "chesscom:1",
    ply: 7,
    ours: "great",
    yours: "good",
    fen: "4k3/8/8/8/8/8/8/4K2R w K - 0 30",
    move: "h1h8",
    rating: 812,
    correctedAt: "2026-12-24T12:00:00Z",
  } as const;
  await phone.signIn();
  await phone.progress.saveLabelCorrection(correction);
  await phone.progress.saveLabelCorrection({ ...correction, yours: "best" });
  await phone.progress.saveLabelCorrection({
    ...correction,
    gameId: "chesscom:2",
  });
  await phone.progress.syncNow();

  await laptop.signIn();
  await laptop.progress.syncNow();
  expect(await laptop.progress.listLabelCorrections("chesscom:1")).toEqual([
    { ...correction, yours: "best" },
  ]);
  expect(await laptop.progress.listLabelCorrections()).toHaveLength(2);

  await laptop.progress.removeLabelCorrection(correction);
  expect(await laptop.progress.listLabelCorrections("chesscom:1")).toEqual([]);
});

describe("practising endgames", () => {
  it("remembers what was started, learnt and passed", async () => {
    const { progress } = await createDevice();
    expect(await progress.listEndgames()).toEqual([]);
    const onChange = vi.fn();
    progress.subscribeEndgames(onChange);

    await progress.startEndgame("lucena");
    expect(await progress.listEndgames()).toEqual([
      {
        endgame: "lucena",
        startedAt: expect.any(String),
        lastAt: expect.any(String),
      },
    ]);
    await progress.saveLearntEndgame("lucena");
    await progress.saveTestedEndgame("lucena", true);
    const [passed] = await progress.listEndgames();
    expect(passed.learntAt).toBeDefined();
    expect(passed.passedAt).toBeDefined();
    expect(onChange).toHaveBeenCalled();
  });

  it("stays passed after a later failure, and lists the latest first", async () => {
    const { progress } = await createDevice();
    const wait = () => new Promise((resolve) => setTimeout(resolve, 5));
    await progress.saveTestedEndgame("lucena", true);
    const [before] = await progress.listEndgames();
    await wait();
    await progress.startEndgame("philidor");
    await wait();
    await progress.saveTestedEndgame("lucena", false);
    const [lucena, philidor] = await progress.listEndgames();
    expect(philidor).not.toHaveProperty("testedAt");
    expect(lucena.passedAt).toBe(before.passedAt);
    expect(lucena.testedAt! > before.testedAt!).toBe(true);
  });
});

describe("learning openings", () => {
  it("remembers what was read, seen and left halfway", async () => {
    const { progress } = await createDevice();
    expect(await progress.listOpenings()).toEqual([]);

    await progress.startOpening("italian");
    const [started] = await progress.listOpenings();
    expect(started).toMatchObject({ opening: "italian", seen: [] });
    expect(started).not.toHaveProperty("readAt");

    await progress.finishReading("italian");
    await progress.saveReachedBranch("italian", "Bc5 c3");
    await progress.saveReachedBranch("italian", "Bc5 c3 Nf6 d3");
    // Starting the branch again doesn't lose the place.
    await progress.saveReachedBranch("italian", "Bc5 c3");
    await progress.saveReachedBranch("italian", "Nf6 d3");
    await progress.saveSeenBranch("italian", "Nf6 d3 Bc5 c3");

    const [italian] = await progress.listOpenings();
    expect(italian.readAt).toBeDefined();
    expect(italian.seen.map(({ moves }) => moves)).toEqual(["Nf6 d3 Bc5 c3"]);
    expect(italian.halfway.map(({ moves }) => moves)).toEqual([
      "Bc5 c3 Nf6 d3",
    ]);
  });

  it("keeps the first dates, and lists the latest opening first", async () => {
    const { progress } = await createDevice();
    const wait = () => new Promise((resolve) => setTimeout(resolve, 5));
    await progress.startOpening("italian");
    await progress.saveSeenBranch("italian", "Bc5 c3");
    const [before] = await progress.listOpenings();
    await wait();
    await progress.startOpening("italian");
    await progress.saveSeenBranch("italian", "Bc5 c3");
    expect(await progress.listOpenings()).toEqual([before]);

    await progress.startOpening("sicilian");
    const list = async () =>
      (await progress.listOpenings()).map(({ opening }) => opening);
    expect(await list()).toEqual(["sicilian", "italian"]);
    await wait();
    await progress.saveReachedBranch("italian", "Nf6 d3");
    expect(await list()).toEqual(["italian", "sicilian"]);
  });

  it("keeps what each of two devices saw, and leaves the rest alone", async () => {
    const phone = await createDevice();
    const laptop = await createDevice();
    await fill(phone);
    await phone.signIn();
    const before = await everything(phone);
    await laptop.signIn();

    await phone.progress.saveSeenBranch("italian", "Bc5 c3");
    await laptop.progress.saveSeenBranch("italian", "Nf6 d3");
    // Later than the phone, but it must not undo what the phone saw.
    await laptop.progress.saveReachedBranch("italian", "Bc5");
    await phone.progress.syncNow();
    let calls = 0;
    laptop.progress.subscribeOpenings(() => calls++);
    await laptop.progress.syncNow();
    expect(calls).toBeGreaterThan(0);
    await phone.progress.syncNow();

    for (const device of [phone, laptop]) {
      const [italian] = await device.progress.listOpenings();
      expect(italian.seen.map(({ moves }) => moves).sort()).toEqual([
        "Bc5 c3",
        "Nf6 d3",
      ]);
      expect(italian.halfway).toEqual([]);
      expect(await everything(device)).toEqual(before);
    }
  });

  it("brings a branch back later each time it goes well, and soon after a slip", async () => {
    const { progress } = await createDevice();
    const moves = "Bc5 c3";
    const daysUntilDue = async () => {
      const [italian] = await progress.listOpenings();
      const last = italian.practised[0]?.practisedAt ?? italian.lastAt;
      return (dueAt(italian, moves)!.getTime() - Date.parse(last)) / 86_400_000;
    };
    await progress.saveSeenBranch("italian", moves);
    expect(await daysUntilDue()).toBe(3);
    for (const days of [7, 16, 35, 90, 90]) {
      await progress.savePractisedBranch("italian", moves, true);
      expect(await daysUntilDue()).toBe(days);
    }
    await progress.savePractisedBranch("italian", moves, false);
    expect(await daysUntilDue()).toBe(1);
    await progress.savePractisedBranch("italian", moves, true);
    expect(await daysUntilDue()).toBe(7);

    const [italian] = await progress.listOpenings();
    expect(italian.practised).toHaveLength(1);
    expect(dueAt(italian, "Nf6 d3")).toBeUndefined();
  });

  it("calls a seen branch learnt once it is passed in practice", async () => {
    const { progress } = await createDevice();
    const learnt = async () =>
      (await progress.listOpenings())[0].learnt.map(({ moves }) => moves);
    await progress.saveSeenBranch("italian", "Bc5 c3");
    await progress.saveSeenBranch("italian", "Nf6 d3");
    expect(await learnt()).toEqual([]);
    await progress.savePractisedBranch("italian", "Bc5 c3", false);
    expect(await learnt()).toEqual([]);
    await progress.savePractisedBranch("italian", "Bc5 c3", true);
    expect(await learnt()).toEqual(["Bc5 c3"]);
    // A slip brings it back sooner, but it stays learnt.
    await progress.savePractisedBranch("italian", "Bc5 c3", false);
    expect(await learnt()).toEqual(["Bc5 c3"]);

    // The first moves of a branch aren't the whole of it.
    await progress.savePractisedBranch("italian", "h6 d4", true);
    expect(await learnt()).toEqual(["Bc5 c3"]);
  });

  it("counts practice from before passing was saved", () => {
    const at = "2026-01-01T00:00:00Z";
    const item = (id: string, data: Json): StoredItem => ({
      kind: "setting",
      id: `opening italian ${id}`,
      data,
      deleted: false,
      changedAt: 0,
    });
    const [italian] = readOpenings([
      item("learnt Bc5 c3", { at }),
      item("learnt Nf6 d3", { at }),
      item("practised Bc5 c3", { at, cleanRuns: 2 }),
      item("practised Nf6 d3", { at, cleanRuns: 0 }),
    ]);
    expect(italian.seen).toHaveLength(2);
    expect(italian.learnt).toEqual([{ moves: "Bc5 c3" }]);
  });

  it("refuses what the account wouldn't take", async () => {
    const { progress } = await createDevice();
    await expect(
      progress.saveSeenBranch("italian", "Nf6 ".repeat(40).trim())
    ).rejects.toThrow("Can't be saved");
    await expect(progress.startOpening("Italian Game")).rejects.toThrow();
  });
});

it("says so when a sign-in doesn't finish", async () => {
  const phone = await createDevice();
  await phone.failSignIn();
  expect(phone.progress.getState()).toMatchObject({
    ready: true,
    status: "browser-only",
    signInFailed: true,
  });
});

it.each([
  ["on", async () => true, true],
  ["off", async () => false, false],
  ["unreachable", () => Promise.reject(new Error("Offline")), false],
])("offers signing in only when Google is on: %s", async (_, canSignIn, on) => {
  const { local } = await createDevice();
  const progress = new Progress({ openLocal: async () => local, canSignIn });
  expect(progress.getState().accountsAvailable).toBe(false);
  await progress.start();
  await new Promise((resolve) => setTimeout(resolve));
  expect(progress.getState().accountsAvailable).toBe(on);
});

it("works without an account", async () => {
  const phone = await createDevice();
  await phone.progress.start();
  await fill(phone);

  const saved = await everything(phone);
  expect(saved.games.map((game) => game.id)).toEqual([
    "chesscom:2",
    "chesscom:1",
  ]);
  expect(saved.quick).toEqual(makeAnalysis("chesscom:1", "quick"));
  expect(saved.standard).toEqual(makeAnalysis("chesscom:1", "standard"));
  expect(saved.sound).toBe(false);
  expect(phone.progress.getState()).toMatchObject({
    ready: true,
    status: "browser-only",
  });
  expect(phone.requests).toEqual([]);
});

it("moves progress into the account, and shows it on another device", async () => {
  const phone = await createDevice();
  await fill(phone);
  const before = await everything(phone);

  await phone.signIn();
  expect(phone.progress.getState()).toMatchObject({
    status: "saved",
    account: { id: playerId },
  });

  const laptop = await createDevice();
  await laptop.signIn();
  expect(await everything(laptop)).toEqual(before);
  expect(await everything(phone)).toEqual(before);
});

it("joins progress made on two devices before signing in", async () => {
  const phone = await createDevice();
  const laptop = await createDevice();
  await phone.progress.saveGames([makeGame("chesscom:1")]);
  await laptop.progress.saveGames([
    makeGame("chesscom:1"),
    makeGame("chesscom:2"),
  ]);
  await laptop.progress.saveAnalysis(makeAnalysis("chesscom:1"));

  await phone.signIn();
  await laptop.signIn();
  await phone.progress.syncNow();

  for (const device of [phone, laptop]) {
    expect(await device.progress.listGames()).toHaveLength(2);
    expect(await device.progress.getAnalysis("chesscom:1", "quick")).toEqual(
      makeAnalysis("chesscom:1")
    );
  }
});

it("doesn't download again what a device already has", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.signIn();
  await phone.progress.syncNow();

  expect(phone.requests).toContain("changedGames");
  expect(phone.requests).not.toContain("games");
  expect(phone.requests).not.toContain("analyses");
});

describe("older games", () => {
  const OLD = makeGame("chesscom:9", { endedAt: "2026-02-01T10:00:00Z" });

  it("stay out of the account until they are analysed", async () => {
    const phone = await createDevice();
    const laptop = await createDevice();
    await phone.signIn();
    await phone.progress.saveOlderGames([OLD]);
    await phone.progress.syncNow();
    await laptop.signIn();
    expect(await phone.progress.listGames()).toEqual([OLD]);
    expect(await phone.local.unsavedCount()).toBe(0);
    expect(await laptop.progress.listGames()).toEqual([]);

    await phone.progress.saveAnalysis(makeAnalysis(OLD.id));
    await phone.progress.syncNow();
    await laptop.progress.syncNow();
    expect(await laptop.progress.listGames()).toEqual([OLD]);
    expect(await laptop.progress.getAnalysis(OLD.id, "quick")).toEqual(
      makeAnalysis(OLD.id)
    );
  });

  it("stay out of it when they are checked in the background", async () => {
    const phone = await createDevice();
    const laptop = await createDevice();
    const recent = makeGame("chesscom:10");
    await phone.signIn();
    await phone.progress.saveGames([recent]);
    await phone.progress.saveOlderGames([OLD]);
    await phone.progress.saveOlderAnalyses([
      makeAnalysis(OLD.id),
      makeAnalysis(recent.id),
    ]);
    await phone.progress.syncNow();
    await laptop.signIn();
    expect(await phone.progress.getAnalysis(OLD.id, "quick")).toBeDefined();
    expect(await phone.local.unsavedCount()).toBe(0);
    expect(await laptop.progress.listGames()).toEqual([recent]);
    expect(await laptop.progress.getAnalysis(recent.id, "quick")).toBeDefined();
  });

  it("say when they were checked by an older version of the app", async () => {
    const { progress } = await createDevice();
    const analysis = makeAnalysis(OLD.id);
    await progress.saveOlderGames([OLD]);
    expect(await progress.hasOldAnalysis(OLD.id, "quick")).toBe(false);
    await progress.saveOlderAnalyses([{ ...analysis, version: 0 }]);
    expect(await progress.hasOldAnalysis(OLD.id, "quick")).toBe(true);
    await progress.saveOlderAnalyses([analysis]);
    expect(await progress.hasOldAnalysis(OLD.id, "quick")).toBe(false);
  });

  it("leave a game that is already here alone", async () => {
    const phone = await createDevice();
    await phone.signIn();
    await phone.progress.saveGames([OLD]);
    await phone.progress.saveOlderGames([OLD]);
    expect(await phone.local.unsavedCount()).toBe(1);
    await phone.progress.syncNow();
    expect((await phone.local.get("games", OLD.id))?.syncedAt).toBeDefined();
  });

  it("go without telling the account, and can come back", async () => {
    const phone = await createDevice();
    await phone.signIn();
    await phone.progress.saveOlderGames([OLD]);
    await phone.progress.deleteGames([OLD.id]);
    expect(await phone.progress.listGames()).toEqual([]);
    expect(await phone.local.unsavedCount()).toBe(0);
    await phone.progress.saveOlderGames([OLD]);
    expect(await phone.progress.listGames()).toEqual([OLD]);
  });

  it("come back in the account too, if it had them", async () => {
    const phone = await createDevice();
    const laptop = await createDevice();
    await phone.signIn();
    await phone.progress.saveGames([OLD]);
    await phone.progress.syncNow();
    await phone.progress.deleteGames([OLD.id]);
    await phone.progress.syncNow();
    await phone.progress.saveOlderGames([OLD]);
    await phone.progress.syncNow();
    await laptop.signIn();
    expect(await laptop.progress.listGames()).toEqual([OLD]);
  });

  it("are read in pieces, each once", async () => {
    const phone = await createDevice();
    await phone.progress.saveOlderGames(
      Array.from({ length: 250 }, (_, i) => makeGame(`chesscom:${i}`))
    );
    const ids = (await phone.progress.listGames()).map(({ id }) => id);
    expect(new Set(ids).size).toBe(250);
    expect(ids).toHaveLength(250);
  });
});

it("forgets a note when the player signs out", async () => {
  const phone = await createDevice();
  await phone.signIn();
  await phone.progress.saveNote("olderGames", "2026/01");
  expect(await phone.progress.getNote("olderGames")).toBe("2026/01");
  expect(await phone.progress.signOut()).toEqual({ unsaved: 0 });
  expect(await phone.progress.getNote("olderGames")).toBeUndefined();
});

it("tells screens which games arrived", async () => {
  const phone = await createDevice();
  const laptop = await createDevice();
  await phone.signIn();
  await laptop.signIn();
  const seen: string[] = [];
  laptop.progress.subscribe((ids) => seen.push(...ids));

  await phone.progress.saveGames([makeGame("chesscom:7")]);
  await phone.progress.syncNow();
  await laptop.progress.syncNow();

  expect(seen).toEqual(["chesscom:7"]);
});

it("doesn't count the same game downloaded again as a change", async () => {
  const phone = await createDevice();
  const laptop = await createDevice();
  await phone.signIn();
  await phone.progress.saveGames([makeGame("chesscom:7")]);
  await phone.progress.syncNow();
  await laptop.signIn();

  const seen: string[] = [];
  laptop.progress.subscribe((ids) => seen.push(...ids));
  await laptop.progress.saveGames([makeGame("chesscom:7")]);
  expect(seen).toEqual([]);
});

it("carries on offline and catches up later", async () => {
  const phone = await createDevice();
  await phone.signIn();
  phone.setOnline(false);
  await phone.progress.saveGames([makeGame("chesscom:1")]);
  await phone.progress.syncNow();

  expect(phone.progress.getState().status).toBe("waiting");
  expect(await phone.progress.listGames()).toHaveLength(1);
  expect(await phone.progress.signOut()).toEqual({ unsaved: 1 });
  expect(await phone.progress.listGames()).toHaveLength(1);

  phone.setOnline(true);
  await phone.progress.syncNow();
  expect(phone.progress.getState().status).toBe("saved");
  expect(await phone.progress.signOut()).toEqual({ unsaved: 0 });
});

it("keeps a change made while an older version was being sent", async () => {
  const phone = await createDevice();
  await phone.signIn();
  await phone.progress.saveSetting("sound", "first");
  const sending = phone.progress.syncNow();
  await phone.progress.saveSetting("sound", "second");
  await sending;
  await phone.progress.syncNow();

  const laptop = await createDevice();
  await laptop.signIn();
  expect(await laptop.progress.getSetting("sound")).toBe("second");
  expect(await phone.progress.getSetting("sound")).toBe("second");
});

it("keeps the latest change when two devices disagree", async () => {
  const phone = await createDevice();
  const laptop = await createDevice();
  await phone.signIn();
  await laptop.signIn();

  await phone.progress.saveSetting("sound", "older");
  await new Promise((resolve) => setTimeout(resolve, 5));
  await laptop.progress.saveSetting("sound", "newer");
  await laptop.progress.syncNow();
  await phone.progress.syncNow();
  await laptop.progress.syncNow();

  expect(await phone.progress.getSetting("sound")).toBe("newer");
  expect(await laptop.progress.getSetting("sound")).toBe("newer");
});

it("never replaces an analysis with an older version", async () => {
  const phone = await createDevice();
  const laptop = await createDevice();
  for (const device of [phone, laptop]) {
    await device.progress.saveGames([makeGame("chesscom:1")]);
  }
  await phone.progress.saveAnalysis(makeAnalysis("chesscom:1", "quick"));
  await laptop.progress.saveAnalysis(
    makeAnalysis("chesscom:1", "quick", ANALYSIS_VERSIONS.quick - 1)
  );
  // An out-of-date analysis isn't given to screens, so the app redoes it.
  expect(
    await laptop.progress.getAnalysis("chesscom:1", "quick")
  ).toBeUndefined();

  await phone.signIn();
  await laptop.signIn();
  await phone.progress.syncNow();
  for (const device of [phone, laptop]) {
    expect(await device.progress.getAnalysis("chesscom:1", "quick")).toEqual(
      makeAnalysis("chesscom:1", "quick")
    );
  }
});

it("removes a chess account and its games everywhere, and can bring them back", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.progress.saveGames([
    makeGame("computer:1", { source: "computer", account: undefined }),
  ]);
  await phone.signIn();
  const laptop = await createDevice();
  await laptop.signIn();

  await laptop.progress.removeChessAccount({
    site: "chesscom",
    username: "ANNA",
  });
  await laptop.progress.syncNow();
  await phone.progress.syncNow();
  for (const device of [phone, laptop]) {
    const { games, quick, accounts } = await everything(device);
    expect(games.map((game) => game.id)).toEqual(["computer:1"]);
    expect(quick).toBeUndefined();
    expect(accounts).toEqual([]);
  }

  await new Promise((resolve) => setTimeout(resolve, 5));
  await phone.progress.saveGames([makeGame("chesscom:1")]);
  await phone.progress.syncNow();
  await laptop.progress.syncNow();
  expect(await laptop.progress.listGames()).toHaveLength(2);
});

it("clears the browser on signing out, but not the account", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.signIn();
  const before = await everything(phone);

  await phone.progress.signOut();
  expect(await everything(phone)).toEqual(empty);
  expect(phone.progress.getState().status).toBe("browser-only");

  await phone.signIn();
  expect(await everything(phone)).toEqual(before);
});

it("keeps progress when a sign-in runs out", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.signIn();
  await phone.expire();

  expect(phone.progress.getState().status).toBe("signed-out");
  expect(await phone.progress.listGames()).toHaveLength(2);
  await expect(phone.progress.deleteMyData()).rejects.toThrow("Sign in again");
  await phone.progress.saveGames([makeGame("chesscom:3")]);
  await phone.signIn();

  const laptop = await createDevice();
  await laptop.signIn();
  expect(await laptop.progress.listGames()).toHaveLength(3);
});

it("never mixes two people's progress in one browser", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.signIn();
  await phone.expire();

  const other = await db.addPlayer();
  await phone.signIn(other);

  expect(await everything(phone)).toEqual(empty);
  const rows = await db.admin("select id from games where user_id = $1", [
    other,
  ]);
  expect(rows).toEqual([]);
});

it("deletes everything, here and on other devices", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.signIn();
  const laptop = await createDevice();
  await laptop.signIn();

  await phone.progress.deleteMyData();

  expect(await everything(phone)).toEqual(empty);
  for (const table of ["games", "analyses", "progress_items"]) {
    expect(
      await db.admin(`select * from ${table} where user_id = $1`, [playerId])
    ).toEqual([]);
  }

  // The laptop finds out when it next opens.
  await laptop.signIn();
  expect(await everything(laptop)).toEqual(empty);
  expect(laptop.progress.getState().status).toBe("browser-only");
});

it("deletes nothing if the account can't be reached", async () => {
  const phone = await createDevice();
  await fill(phone);
  await phone.signIn();
  const before = await everything(phone);
  phone.setOnline(false);

  await expect(phone.progress.deleteMyData()).rejects.toThrow("Offline");
  expect(await everything(phone)).toEqual(before);
});

it("refuses a setting too big for the account, and treats null as removing", async () => {
  const phone = await createDevice();
  await phone.signIn();
  await expect(
    phone.progress.saveSetting("notes", "x".repeat(3_000))
  ).rejects.toThrow("Too big");

  await phone.progress.saveSetting("sound", true);
  await phone.progress.saveSetting("sound", null);
  await phone.progress.syncNow();
  expect(phone.progress.getState().status).toBe("saved");
  expect(await phone.progress.getSetting("sound")).toBeUndefined();
});

it("filters games by account and date", async () => {
  const { progress } = await createDevice();
  await progress.saveGames([
    makeGame("chesscom:1", { endedAt: "2026-11-30T23:59:59Z" }),
    makeGame("chesscom:2", { endedAt: "2026-12-01T00:00:00Z" }),
    makeGame("lichess:3", {
      endedAt: "2026-12-05T00:00:00Z",
      account: { site: "lichess", username: "anna" },
    }),
    makeGame("chesscom:4", { endedAt: "2027-01-01T00:00:00Z" }),
  ]);
  const games = await progress.listGames({
    account: { site: "chesscom", username: "anna" },
    from: "2026-12-01",
    to: "2027-01-01",
  });
  expect(games.map((game) => game.id)).toEqual(["chesscom:2"]);
});

it("lists the games of several chess accounts together", async () => {
  const { progress } = await createDevice();
  const ann = { site: "chesscom", username: "Ann" } as const;
  const bo = { site: "lichess", username: "Bo" } as const;
  const cy = { site: "lichess", username: "Cy" } as const;
  await progress.saveGames([
    { ...makeGame("chesscom:1"), account: ann },
    { ...makeGame("lichess:2"), account: bo },
    { ...makeGame("lichess:3"), account: cy },
  ]);
  const idsOf = async (filter: Parameters<typeof progress.listGames>[0]) =>
    (await progress.listGames(filter)).map(({ id }) => id).sort();

  expect(await idsOf({ accounts: [ann, { ...bo, username: "bo" }] })).toEqual([
    "chesscom:1",
    "lichess:2",
  ]);
  expect(await idsOf({ account: cy })).toEqual(["lichess:3"]);
  expect(await idsOf({ accounts: [] })).toEqual([]);

  await progress.saveChessAccount(ann);
  await progress.saveChessAccount(bo);
  await progress.removeChessAccount(bo);
  expect(await idsOf({})).toEqual(["chesscom:1", "lichess:3"]);
  expect(await progress.listChessAccounts()).toEqual([ann]);
});
