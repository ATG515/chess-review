/*
 * A quick reading of what a PGN repeats, so that it needn't be stored twice.
 * It doesn't check the moves. pack.ts compares the result with the real game
 * and stores the full version if anything differs.
 */

const CLOCK = /\[%clk (\d+):(\d+):([\d.]+)\]/g;
const NOT_A_MOVE = /^(\d+\.*|\$\d+|1-0|0-1|1\/2-1\/2|\*)$/;

export const movesAndClocks = (pgn: string) => {
  const text = pgn.replace(/^\s*\[.*\]\s*$/gm, "");
  const clocks = Array.from(text.matchAll(CLOCK), ([, h, m, s]) =>
    // Whole tenths, so that 9:58.3 is 598.3 and not 598.2999999.
    Number((Number(h) * 3600 + Number(m) * 60 + Number(s)).toFixed(3))
  );
  const moves = text
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\d+\.+/g, " ")
    .split(/\s+/)
    .filter((token) => token && !NOT_A_MOVE.test(token));

  return { moves, ...(clocks.length > 0 && { clocks }) };
};

/** The final position, which Chess.com writes as a header. */
export const positionHeader = (pgn: string) =>
  /^\[CurrentPosition "(.+)"\]/m.exec(pgn)?.[1];
