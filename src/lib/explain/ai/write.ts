import { isFaithful } from "./check";
import { factsFor, toGame } from "./facts";
import { keyOf, type WordingRequest } from "./request";

/** The one place that names the model. It is free and open. */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const TIMEOUT = 25_000;

const INSTRUCTIONS = `You are a friendly chess coach. Your player is rated about 1000.
You get numbered items. Each holds facts from a chess engine about a mistake or about a good line of moves.
For each item write one or two short sentences, 35 words at most, that help the player understand why.
- For a mistake: say what it allowed, then name the better move and what it does.
- For a line: say what its first move does and why that helps, then what is won, lost or threatened next. Leave out moves that don't matter.
- Say how the game stands only as the result of the whole line, never of one quiet move.
- Vary how the sentences start. Never write "this line starts with", "a sequence of moves" or "after several moves": say what happens.
- Use only the facts of that item. Never add a move, a square, a threat or a plan that is not in them.
- Say whose piece it is exactly as the facts do, such as "your knight" or "White's knight".
- Write moves exactly as the facts do, such as Nxe5. Mention at most two.
- Plain, simple English. No scores, no numbers, no exclamation marks, no formatting.
Answer with JSON only: an object with each item's number as the key and your sentences as the value, like {"1": "...", "2": "..."}.`;

export interface CloudflareKeys {
  accountId: string;
  token: string;
}

/** Thrown when Cloudflare didn't answer. Never holds the key. */
export class WordingFailed extends Error {
  constructor(readonly status: number) {
    super(`The model answered with status ${status}`);
  }
}

/**
 * Has the model write about each item, and keeps only what the facts support.
 * One call covers the whole request.
 */
export const writeWording = async (
  request: WordingRequest,
  { accountId, token }: CloudflareKeys,
  send: typeof fetch = fetch
): Promise<Record<string, string>> => {
  const game = toGame(request);
  const items = request.items.map((item) => ({
    key: keyOf(item),
    facts: factsFor(game, item),
  }));

  const response = await send(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: INSTRUCTIONS },
          {
            role: "user",
            content: items
              .map(({ facts }, i) => `Item ${i + 1}\n${facts}`)
              .join("\n\n"),
          },
        ],
        max_completion_tokens: 200 + items.length * 90,
        temperature: 0.3,
        // It would spend the whole answer on thinking.
        chat_template_kwargs: { enable_thinking: false },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    }
  );
  if (!response.ok) throw new WordingFailed(response.status);

  const answers = readAnswers(await response.json());
  return Object.fromEntries(
    items.flatMap(({ key, facts }, i) => {
      const answer = answers[String(i + 1)];
      if (typeof answer !== "string") return [];
      const text = answer.trim().replace(/'/g, "’");
      return isFaithful(text, facts) ? [[key, text]] : [];
    })
  );
};

/** Cloudflare has two shapes of answer, depending on the model. */
interface ModelReply {
  result?: {
    response?: unknown;
    choices?: { message?: { content?: unknown } }[];
  };
}

const readAnswers = (reply: ModelReply): Record<string, unknown> => {
  const { result } = reply;
  const content = result?.choices?.[0]?.message?.content ?? result?.response;
  if (typeof content === "object" && content !== null) {
    return content as Record<string, unknown>;
  }
  const json = /\{[\s\S]*\}/.exec(String(content ?? ""))?.[0];
  try {
    return json ? JSON.parse(json) : {};
  } catch {
    return {};
  }
};
