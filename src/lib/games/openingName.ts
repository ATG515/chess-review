import type { Opening } from "@/core";

/**
 * Chess.com gives an address:
 * ".../openings/Caro-Kann-Defense-Spike-Variation-2...d5".
 */
export const readChessComOpening = (
  url?: string,
  eco?: string
): Opening | undefined => {
  const slug = url?.split("/openings/")[1];
  if (!slug || slug === "Undefined") return undefined;

  // Moves follow the name: "-2.e3", "-1...e5", "...3.Bf4", "-with-1-e4".
  const name = slug.split(/-?\.{3}|-with-|-\d/)[0];
  const family = name.match(FAMILY)?.[0] ?? name;
  const variation = name.slice(family.length + 1);

  return createOpening(
    variation ? `${unslug(family)}: ${unslug(variation)}` : unslug(family),
    eco
  );
};

/** Lichess gives "Caro-Kann Defense: Exchange Variation". */
export const readLichessOpening = (opening?: {
  name: string;
  eco?: string;
}): Opening | undefined => opening && createOpening(opening.name, opening.eco);

const createOpening = (rawName: string, eco?: string): Opening => {
  const name = rawName.trim().replace(/'/g, "’");
  // Players know this one by its own name, not as an Italian Game.
  const family = name.includes("Giuoco Pianissimo")
    ? "Giuoco Pianissimo"
    : name.split(/[:,]/)[0].trim();
  return { eco, name, family };
};

const unslug = (slug: string): string =>
  PROPER_NAMES.reduce(
    (text, [from, to]) => text.replace(from, to),
    slug.replace(HYPHENATED, (pair) => pair.replace("-", "\u2011"))
  )
    .replace(/-/g, " ")
    .replace(/\u2011/g, "-");

const FAMILY =
  /^.+?-(Defense|Opening|Attack|Game|System|Gambit(-Accepted|-Declined)?)(?=-|$)/;

const HYPHENATED =
  /Caro-Kann|Nimzowitsch-Larsen|Nimzo-(Indian|Larsen)|Bogo-Indian|Semi-Slav|Blackmar-Diemer|Neo-Grunfeld|Pseudo-Trompowsky/g;

const PROPER_NAMES: [RegExp, string][] = [
  [
    /\b(King|Queen|Bishop|Petrov|Alekhine|Bird|Owen|Grob|Anderssen|Santasiere|Dunst|Ware)s\b/g,
    "$1’s",
  ],
  [/Van-t-Kruijs/, "Van ’t Kruijs"],
  [/Grunfeld/, "Grünfeld"],
  [/Reti\b/, "Réti"],
];
