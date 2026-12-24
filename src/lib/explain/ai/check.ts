/**
 * Holds a text from a language model against the facts it was given. Whatever
 * it adds, such as a move, a square or whose piece it is, gets it dropped, and
 * the app's own sentence is shown instead.
 */
const MIN_LENGTH = 20;

const PIECE = "pawn|knight|bishop|rook|queen|king";
const SAN =
  /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8]=[QRBN])/g;
const SQUARE = /[a-h][1-8]/g;
const OWNED = new RegExp(
  `\\b(your|white's|black's|their|his|her|opponent's|own)\\s+(?:\\w+\\s+)?(${PIECE})s?\\b`,
  "g"
);

/** Words for chess ideas, each allowed only when the facts say as much. */
const IDEAS: [said: RegExp, needs: RegExp][] = [
  [/\b(check)?mat(e|es|ed|ing)\b/, /checkmate/],
  [/\bstalemate/, /stalemate/],
  [/\bcheck(s|ed|ing)?\b/, /check/],
  [/\bfork/, /together|\bfork/],
  [/\bpin(s|ned|ning)?\b/, /\bpins?\b/],
  [/\btrap/, /\btrap/],
  [/\bcastl/, /castl/],
  [/\bpromot/, /becomes a|into a queen/],
  [/\bsacrific/, /offers?\b/],
  [
    /\b(for free|free (pawn|knight|bishop|rook|queen))/,
    /for free|unguarded|wins? a/,
  ],
  [
    /\b(undefended|unprotected|unguarded|hanging|hangs|loose)\b/,
    /unguarded|unprotected|for free|stopped protecting|nothing protects|no longer protects|can take|wins? a/,
  ],
  [/\b(even|equal|balanced)\b/, /\beven\b|equal|level/],
  [
    /\b(skewer|discover|zugzwang|en passant|x-ray|battery|back.rank|tempo|smothered|perpetual)/,
    /(?!)/,
  ],
  [/\bpassed pawn/, /passed pawn/],
  [/\bopen file/, /open file/],
  [/\bdraw/, /drawn|draw\b/],
];

/** Reading the moves out says less than the app's own sentence. */
const LISTING =
  /\b(line (starts|begins|ends|involves)|after (several|some|a few|more|the following)\b.*\b(moves|exchanges|trades)|(sequence|series) (of|where|that))\b/;

export const countWords = (text: string) => text.trim().split(/\s+/).length;

const plain = (text: string) => text.replace(/[’‘]/g, "'");
const all = (text: string, pattern: RegExp) => text.match(pattern) ?? [];

export const isFaithful = (
  text: string,
  facts: string,
  maxLength = 360
): boolean => whatIsWrong(text, facts, maxLength) === undefined;

const PLACED = new RegExp(`\\b(${PIECE}) on ([a-h][1-8])`, "g");
const NUMBER = /\d+/g;

/** What a text adds to its facts, or undefined when it adds nothing. */
export const whatIsWrong = (
  text: string,
  facts: string,
  maxLength: number
): string | undefined => {
  if (text.length < MIN_LENGTH || text.length > maxLength) return "length";
  // A move, such as "a6" or "5… a6", may start a sentence.
  if (
    !/^(?:\d+(?:\.|…) ?)?(?:[A-Z]|[a-h][1-8x])[^\n!{}*#_[\]<>]*[.]$/.test(text)
  )
    return "form";

  const said = plain(text);
  const known = plain(facts);
  const isAdded = (pattern: RegExp, from: string, to: string) => {
    const allowed = new Set<string>(all(to, pattern));
    return all(from, pattern).find((found) => !allowed.has(found));
  };
  const added = isAdded(SAN, said, known) ?? isAdded(SQUARE, said, known);
  if (added) return added;
  // Counts and scores. The digit of a square or a move is fine.
  const bare = (of: string) => of.replace(SAN, "").replace(SQUARE, "");
  const number = isAdded(NUMBER, bare(said), bare(known));
  if (number || said.includes("%")) return `number ${number}`;

  const lower = said.toLowerCase();
  const lowerFacts = known.toLowerCase();
  const hasPlayer = /\byou(r)?\b/.test(lowerFacts);
  if (!hasPlayer && /\byou(r)?\b/.test(lower)) return "you";

  const piece =
    isAdded(PLACED, lower, lowerFacts) ??
    all(lower, new RegExp(`\\b(${PIECE})(?=s?\\b)`, "g")).find(
      (name) => !lowerFacts.includes(name)
    );
  if (piece) return piece;

  const owned = new Set(
    [...lowerFacts.matchAll(OWNED)].map(([, owner, name]) => owner + name)
  );
  for (const [found, owner, name] of lower.matchAll(OWNED)) {
    const isNamed = ["your", "white's", "black's"].includes(owner);
    // "Their" could be either side when nobody is "you".
    if (!isNamed && !hasPlayer) return found;
    const isKnown = isNamed
      ? owned.has(owner + name)
      : owned.has(`white's${name}`) || owned.has(`black's${name}`);
    if (!isKnown) return found;
  }

  return (
    LISTING.exec(lower)?.[0] ??
    IDEAS.flatMap(([idea, needs]) =>
      needs.test(lowerFacts) ? [] : (idea.exec(lower)?.[0] ?? [])
    )[0]
  );
};
