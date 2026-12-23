import { isFaithful } from "./check";
import { factsFor, factsOfGame, toGame } from "./facts";
import { STORY_KEY, wordingKey, type WordingRequest } from "./request";

/** The one place that names the model. It is free and open. */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const TIMEOUT = 25_000;

const COACH = `You are a warm, sharp chess coach talking to a player rated about 1000 about their own game.
Write like a person at the board: plain words, short sentences, concrete reasons. Explain WHY, not just what.
Rules:
- Use only what the facts say. Never add a move, a square, a threat or a plan that is not in them.
- Say whose piece it is exactly as the facts do, such as "your knight" or "White's knight".
- Write moves exactly as the facts do, such as Nxe5.
- No scores, no exclamation marks, no formatting, no praise words like "great job".
- Never mention "the facts", "the engine" or "the line".`;

const ABOUT_MOVES = `${COACH}
You get numbered moments from the game.
For a MISTAKE write two texts:
- "why": two or three sentences, 45 words at most. What the move overlooked, how the other side uses it step by step, and what that costs. Name the pieces involved and why the piece can't be saved or the attack can't be stopped.
- "better": one or two sentences, 35 words at most. Make the better move part of a full sentence, as in "Rf7 keeps an eye on ...", then say what it attacks, protects or prevents and how that solves the problem.
When the other side made the mistake, tell the player what chance it gave them.
For A GOOD MOVE write only "why": two sentences, 40 words at most. What problem the move solved or what chance it used, and why other moves would not have.
Answer with JSON only, like {"1": {"why": "...", "better": "..."}, "2": {"why": "..."}}.`;

const ABOUT_GAME = `${COACH}
You get the course of a whole game. Tell its story in three or four sentences, 70 words at most: how it began, the moment that decided it and why, and how it ended. Pick what mattered and leave the rest out. Name at most three moves, and say in words what happened on the board. Connect the events, so the player understands how one led to the next. Don't give advice.
Answer with JSON only, like {"story": "..."}.`;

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

/** One question for the model, and how to read and check its answer. */
export interface Question {
  instructions: string;
  facts: string;
  maxTokens: number;
  read: (answer: Record<string, unknown>) => Text[];
}

interface Text {
  key: string;
  text: unknown;
  /** What the text is held against. */
  facts: string;
  maxLength: number;
}

const AT_ONCE = 3;
const MAX_LENGTH = 360;
const MAX_STORY_LENGTH = 560;

export const toQuestions = (request: WordingRequest): Question[] => {
  const game = toGame(request);
  const items = request.items.map((item) => ({
    ...item,
    facts: factsFor(game, item),
  }));
  const story = factsOfGame(game, request.about);
  const questions: Question[] = [
    {
      instructions: ABOUT_GAME,
      facts: story,
      maxTokens: 300,
      read: (answer) => [
        {
          key: STORY_KEY,
          text: answer.story,
          facts: story,
          maxLength: MAX_STORY_LENGTH,
        },
      ],
    },
  ];
  // Asked side by side, a few at a time, so that nobody waits for one long
  // answer.
  for (let from = 0; from < items.length; from += AT_ONCE) {
    const some = items.slice(from, from + AT_ONCE);
    questions.push({
      instructions: ABOUT_MOVES,
      facts: some
        .map(({ facts }, i) => `Moment ${i + 1}\n${facts}`)
        .join("\n\n"),
      maxTokens: 150 + some.length * 170,
      read: (answer) =>
        some.flatMap(({ kind, ply, facts }, i) => {
          const texts = (answer[String(i + 1)] ?? {}) as Record<
            string,
            unknown
          >;
          return (["why", "better"] as const)
            .filter((part) => part === "why" || kind === "mistake")
            .map((part) => ({
              key: wordingKey(part, ply),
              text: texts[part],
              facts,
              maxLength: MAX_LENGTH,
            }));
        }),
    });
  }
  return questions;
};

/**
 * Has the model write about a game and its biggest moments, and keeps only
 * what the facts support.
 */
export const writeWording = async (
  request: WordingRequest,
  keys: CloudflareKeys,
  send: typeof fetch = fetch
): Promise<Record<string, string>> => {
  const answers = await Promise.allSettled(
    toQuestions(request).map(async (question) =>
      question.read(await askModel(question, keys, send))
    )
  );
  const failed = answers.find((answer) => answer.status === "rejected");
  if (failed && answers.every(({ status }) => status === "rejected")) {
    throw failed.reason;
  }
  return Object.fromEntries(
    answers
      .flatMap((answer) => (answer.status === "fulfilled" ? answer.value : []))
      .flatMap(({ key, text, facts, maxLength }) => {
        if (typeof text !== "string") return [];
        const tidy = text.trim().replace(/'/g, "’");
        return isFaithful(tidy, facts, maxLength) ? [[key, tidy]] : [];
      })
  );
};

export const askModel = async (
  { instructions, facts, maxTokens }: Question,
  { accountId, token }: CloudflareKeys,
  send: typeof fetch,
  model = MODEL
): Promise<Record<string, unknown>> => {
  const response = await send(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: facts },
        ],
        max_completion_tokens: maxTokens,
        temperature: 0.4,
        // It would spend the whole answer on thinking.
        chat_template_kwargs: { enable_thinking: false },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    }
  );
  if (!response.ok) throw new WordingFailed(response.status);
  return readAnswer(await response.json());
};

/** Cloudflare has two shapes of answer, depending on the model. */
interface ModelReply {
  result?: {
    response?: unknown;
    choices?: { message?: { content?: unknown } }[];
  };
}

const readAnswer = (reply: ModelReply): Record<string, unknown> => {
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
