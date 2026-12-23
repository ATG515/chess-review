/**
 * Removes what other parts of the app keep in this browser beside the saved
 * progress: an unfinished game against the computer, computer games not saved
 * yet, the AI's sentences, and what the older version of the app left.
 */
export const clearBrowser = () => {
  localStorage.clear();
  sessionStorage.clear();
  indexedDB.deleteDatabase("games");
};
