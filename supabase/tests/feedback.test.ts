import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, Database, Query } from "./database";

let db: Database;

const send = (
  { id = crypto.randomUUID(), message = "The board is stuck", pictures = 0 },
  query: Query = db.visitor
) =>
  query(
    `select send_feedback($1, $2, null, '/games/[id]', 'A browser',
       $3::smallint)`,
    [id, message, pictures]
  );

const addPicture = (path: string, bucket = "feedback") =>
  db.visitor("insert into storage.objects (bucket_id, name) values ($1, $2)", [
    bucket,
    path,
  ]);

const count = async (table: string) =>
  (await db.admin<{ n: number }>(`select count(*)::int as n from ${table}`))[0]
    .n;

beforeAll(async () => {
  db = await createDatabase();
});
beforeEach(() => db.run("delete from storage.objects; delete from feedback"));
afterAll(() => db.close());

describe("sending feedback", () => {
  it("works without an account, and keeps a repeat only once", async () => {
    const id = crypto.randomUUID();
    await send({ id });
    await send({ id, message: "Something else" });
    expect(await db.admin("select id, message from feedback")).toEqual([
      { id, message: "The board is stuck" },
    ]);
  });

  it("can't be read, changed or written directly by anyone", async () => {
    await send({});
    const player = db.player(await db.addPlayer());
    for (const query of [db.visitor, player]) {
      for (const sql of [
        "select * from feedback",
        "update feedback set message = 'x'",
        "delete from feedback",
        "truncate feedback",
        `insert into feedback (id, message, page, device, screenshots)
         values (gen_random_uuid(), 'x', '/', 'x', 0)`,
      ]) {
        await expect(query(sql)).rejects.toThrow("permission denied");
      }
    }
  });

  it.each([
    [{ message: "x".repeat(4001) }, "feedback_message_size"],
    [{ message: " \n " }, "feedback_message_size"],
    [{ pictures: 4 }, "feedback_screenshots"],
  ])("refuses what doesn't fit", async (feedback, problem) => {
    await expect(send(feedback)).rejects.toThrow(problem);
  });

  it("stops at 100 a day", async () => {
    await db.run(`insert into feedback (id, message, page, device, screenshots)
      select gen_random_uuid(), 'x', '/', 'x', 0 from generate_series(1, 99)`);
    await send({});
    await expect(send({})).rejects.toThrow("Too much feedback");
    await db.run("update feedback set created_at = now() - interval '2 days'");
    await send({});
    expect(await count("feedback")).toBe(101);
  });
});

describe("screenshots", () => {
  it("takes as many as the feedback said", async () => {
    const id = crypto.randomUUID();
    await send({ id, pictures: 2 });
    await addPicture(`${id}/1.jpg`);
    await addPicture(`${id}/2.jpg`);
    for (const path of [
      `${id}/3.jpg`,
      `${id}/1.png`,
      `${id}/more/1.jpg`,
      `${crypto.randomUUID()}/1.jpg`,
    ]) {
      await expect(addPicture(path)).rejects.toThrow("row-level security");
    }
    await expect(addPicture(`${id}/1.jpg`, "other")).rejects.toThrow(
      "row-level security"
    );
  });

  it("takes none for feedback from earlier", async () => {
    const id = crypto.randomUUID();
    await send({ id, pictures: 1 });
    await db.run("update feedback set created_at = now() - interval '2 hours'");
    await expect(addPicture(`${id}/1.jpg`)).rejects.toThrow(
      "row-level security"
    );
  });

  it("stops at 1,000 pictures, and still takes the words", async () => {
    await db.run(`insert into storage.objects (bucket_id, name)
      select 'feedback', n::text from generate_series(1, 1000) n`);
    const id = crypto.randomUUID();
    await send({ id, pictures: 1 });
    await expect(addPicture(`${id}/1.jpg`)).rejects.toThrow(
      "row-level security"
    );
  });

  it("shows none of them to anyone", async () => {
    const id = crypto.randomUUID();
    await send({ id, pictures: 1 });
    await addPicture(`${id}/1.jpg`);
    const player = db.player(await db.addPlayer());
    for (const query of [db.visitor, player]) {
      expect(await query("select * from storage.objects")).toEqual([]);
    }
    expect(await count("storage.objects")).toBe(1);
  });
});
