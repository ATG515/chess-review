/** Work for this long at most before letting the page draw again. */
const PIECE_MS = 4;
const PROGRESS_MS = 100;

/** Like `flatMap`, in small pieces, so that a long list never holds up the page. */
export const mapInPieces = async <T, R>(
  items: T[],
  read: (item: T) => R | undefined
): Promise<R[]> => {
  const results: R[] = [];
  let pieceStart = performance.now();

  for (const item of items) {
    if (performance.now() - pieceStart > PIECE_MS) {
      await new Promise((resolve) => setTimeout(resolve));
      pieceStart = performance.now();
    }
    const result = read(item);
    if (result !== undefined) results.push(result);
  }
  return results;
};

/** Passes on at most 10 calls a second. Report the last value separately. */
export const limitRate = <T>(
  callback?: (value: T) => void
): ((value: T) => void) => {
  let lastCall = -Infinity;
  return (value) => {
    if (performance.now() - lastCall < PROGRESS_MS) return;
    lastCall = performance.now();
    callback?.(value);
  };
};
