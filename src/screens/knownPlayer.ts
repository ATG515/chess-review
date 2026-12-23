/**
 * A note in the browser that someone here has a chess account in the app. The
 * landing page reads it before anything is drawn, so players go straight to
 * Home. The accounts themselves are in the saved progress.
 */
export const KNOWN_PLAYER = "chess-review-known-player";

export const noteKnownPlayer = (isKnown: boolean) => {
  try {
    if (isKnown) localStorage.setItem(KNOWN_PLAYER, "1");
    else localStorage.removeItem(KNOWN_PLAYER);
  } catch {
    // Storage can be turned off. The landing page then finds out a bit later.
  }
};
