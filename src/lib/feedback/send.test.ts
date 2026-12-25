import { afterEach, expect, it, vi } from "vitest";
import { type Feedback, FeedbackSender } from "./send";

const sender = new FeedbackSender("https://example.supabase.co", "public-key");
const picture = new Blob(["picture"], { type: "image/jpeg" });
const feedback: Feedback = {
  id: "11111111-1111-4111-8111-111111111111",
  message: "The board is stuck",
  page: "/games/[id]",
  device: "A browser",
  screenshots: [picture, picture],
};

/** Answers the words with `words` and each upload with the next of `uploads`. */
const answer = (words: number, uploads: (Response | Error)[] = []) => {
  const calls = vi.fn(async (url: string, init: RequestInit) => {
    void init;
    if (url.includes("/rpc/")) return new Response(null, { status: words });
    const next = uploads.shift() ?? Response.json({});
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", calls);
  return calls;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("sends the words first, then each screenshot in its own place", async () => {
  const calls = answer(204);
  expect(await sender.send(feedback)).toEqual({ missing: 0 });

  const root = "https://example.supabase.co";
  expect(calls.mock.calls.map(([url]) => url)).toEqual([
    `${root}/rest/v1/rpc/send_feedback`,
    `${root}/storage/v1/object/feedback/${feedback.id}/1.jpg`,
    `${root}/storage/v1/object/feedback/${feedback.id}/2.jpg`,
  ]);
  expect(JSON.parse(String(calls.mock.calls[0][1].body))).toEqual({
    id: feedback.id,
    message: feedback.message,
    email: null,
    page: feedback.page,
    device: feedback.device,
    screenshots: 2,
  });
});

it("throws when the words don't arrive, and uploads nothing", async () => {
  const calls = answer(400);
  await expect(sender.send(feedback)).rejects.toThrow("400");
  expect(calls).toHaveBeenCalledTimes(1);
});

it("says how many screenshots are missing after a second try", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const refused = () => Response.json({ statusCode: "403" }, { status: 400 });
  answer(204, [refused(), new Error("offline"), refused(), refused()]);
  expect(await sender.send(feedback)).toEqual({ missing: 2 });
});

it("counts a screenshot that is already there as sent", async () => {
  answer(204, [Response.json({ statusCode: "409" }, { status: 400 })]);
  expect(await sender.send(feedback)).toEqual({ missing: 0 });
});
