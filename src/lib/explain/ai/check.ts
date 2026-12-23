/**
 * Holds a text from a language model against the facts it was given. Whatever
 * it adds, such as a move, a square or whose piece it is, gets it dropped, and
 * the app's own sentence is shown instead.
 */
const MIN_LENGTH = 20;
const MAX_LENGTH = 260;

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
  [/\bfork/, /together/],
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
    /unguarded|unprotected|for free|stopped protecting|can take|wins? a/,
  ],
  [/\b(even|equal|balanced)\b/, /\beven\b/],
  [
    /\b(skewer|discover|zugzwang|en passant|x-ray|battery|back.rank|tempo|smothered|perpetual|passed pawn|open file|draw)/,
    /(?!)/,
  ],
];

/** Reading the moves out says less than the app's own sentence. */
const LISTING =
  /\b(line (starts|begins|ends|involves)|after (several|some|a few|more|the following)\b.*\b(moves|exchanges|trades)|(sequence|series) (of|where|that))\b/;

const plain = (text: string) => text.replace(/[’‘]/g, "'");
const all = (text: string, pattern: RegExp) => text.match(pattern) ?? [];

export const isFaithful = (text: string, facts: string): boolean => {
  if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) return false;
  if (!/^[A-Z][^\n!{}*#_[\]<>]*[.]$/.test(text)) return false;

  const said = plain(text);
  const known = plain(facts);
  const knownMoves = new Set<string>(all(known, SAN));
  if (all(said, SAN).some((san) => !knownMoves.has(san))) return false;
  const knownSquares = new Set<string>(all(known, SQUARE));
  if (all(said, SQUARE).some((square) => !knownSquares.has(square))) {
    return false;
  }
  // Counts and scores. The digit of a square or a move is fine.
  const bare = said.replace(SAN, "").replace(SQUARE, "");
  if (/\d|%/.test(bare)) return false;

  const lower = said.toLowerCase();
  const lowerFacts = known.toLowerCase();
  const hasPlayer = /\byou(r)?\b/.test(lowerFacts);
  if (!hasPlayer && /\byou(r)?\b/.test(lower)) return false;

  const pieces = all(lower, new RegExp(`\\b(${PIECE})(?=s?\\b)`, "g"));
  if (pieces.some((piece) => !lowerFacts.includes(piece))) return false;

  const owned = new Set(
    [...lowerFacts.matchAll(OWNED)].map(([, owner, piece]) => owner + piece)
  );
  for (const [, owner, piece] of lower.matchAll(OWNED)) {
    if (["your", "white's", "black's"].includes(owner)) {
      if (!owned.has(owner + piece)) return false;
    } else if (!hasPlayer) {
      // "Their" could be either side when nobody is "you".
      return false;
    } else if (!owned.has(`white's${piece}`) && !owned.has(`black's${piece}`)) {
      return false;
    }
  }

  if (LISTING.test(lower)) return false;
  return IDEAS.every(
    ([idea, needs]) => !idea.test(lower) || needs.test(lowerFacts)
  );
};
