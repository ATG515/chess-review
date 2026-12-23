import { APP } from "@/config/app";

/**
 * Makes requests to one chess site, politely:
 * - one request at a time, as both sites ask;
 * - after a refusal or failure, no request at all until a waiting time is over,
 *   and a longer one each time it happens again;
 * - never retries by itself, and never pretends to be something else.
 */
export interface SiteClient {
  /** Resolves for any answer the site gave on purpose, including "not found". */
  get<T>(
    url: string,
    options: RequestOptions<T>
  ): Promise<T | typeof NOT_FOUND>;
}

export interface RequestOptions<T> {
  read: (response: Response) => Promise<T>;
  accept?: string;
  signal?: AbortSignal;
}

export const NOT_FOUND = Symbol("not found");

/** The site refused, failed or couldn't be reached. Try again at `retryAt`. */
export class SiteNotAnsweringError extends Error {
  constructor(readonly retryAt: number) {
    super("The chess site is not answering");
    this.name = "SiteNotAnsweringError";
  }
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Lichess asks for a full minute after a 429. */
const WAIT_AFTER_REFUSAL = MINUTE;
const WAIT_AFTER_FAILURE = 10 * SECOND;
const LONGEST_WAIT = 30 * MINUTE;
const REQUEST_TIMEOUT = MINUTE;

const FOUND_NOTHING_STATUSES = [404, 410];

export const createSiteClient = ({
  fetch: fetchFn = (...args: Parameters<typeof fetch>) => fetch(...args),
  now = Date.now,
}: {
  fetch?: typeof fetch;
  now?: () => number;
} = {}): SiteClient => {
  let lastRequest: Promise<unknown> = Promise.resolve();
  let failuresInARow = 0;
  let retryAt = 0;

  const fail = (wait: number): SiteNotAnsweringError => {
    const longerWait = wait * 2 ** failuresInARow;
    failuresInARow++;
    retryAt = now() + Math.max(wait, Math.min(longerWait, LONGEST_WAIT));
    return new SiteNotAnsweringError(retryAt);
  };

  const send = async <T>(
    url: string,
    { read, accept = "application/json", signal }: RequestOptions<T>
  ): Promise<T | typeof NOT_FOUND> => {
    signal?.throwIfAborted();
    if (now() < retryAt) throw new SiteNotAnsweringError(retryAt);

    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT);
    try {
      const response = await fetchFn(url, {
        headers: { accept, ...getIdentity() },
        // Never an old copy from the browser without asking if it changed.
        cache: "no-cache",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });

      if (FOUND_NOTHING_STATUSES.includes(response.status)) {
        failuresInARow = 0;
        return NOT_FOUND;
      }
      if (response.status === 429 || response.status === 403) {
        throw fail(
          Math.max(WAIT_AFTER_REFUSAL, getRetryAfter(response, now()))
        );
      }
      if (!response.ok) throw fail(WAIT_AFTER_FAILURE);

      const result = await read(response);
      failuresInARow = 0;
      return result;
    } catch (error) {
      // The person left the screen: that isn't the site's fault.
      if (signal?.aborted) throw signal.reason;
      if (error instanceof SiteNotAnsweringError) throw error;
      throw fail(WAIT_AFTER_FAILURE);
    }
  };

  return {
    get: (url, options) => {
      const request = lastRequest.then(() => send(url, options));
      lastRequest = request.catch(() => undefined);
      return request;
    },
  };
};

/**
 * Says who we are and how to reach us. Browsers don't let a page do this: there,
 * the site sees the address of the page the request comes from instead.
 */
const getIdentity = (): Record<string, string> =>
  typeof window === "undefined"
    ? {
        "User-Agent": `${APP.name.replace(/\s/g, "")} (contact: ${APP.contactEmail})`,
      }
    : {};

const getRetryAfter = (response: Response, now: number): number => {
  const header = response.headers.get("retry-after");
  if (!header) return 0;

  const seconds = Number(header);
  const wait = Number.isNaN(seconds)
    ? Date.parse(header) - now
    : seconds * SECOND;
  return Number.isNaN(wait) ? 0 : wait;
};
