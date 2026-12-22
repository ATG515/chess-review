/** Survives the trip to Google and back, in this tab only. */
const KEY = "chess-review-signing-in";

export type SignInPurpose = "save" | "log-in";

export const noteSignIn = (purpose: SignInPurpose) =>
  sessionStorage.setItem(KEY, purpose);

/** Why the person went to Google, if they just did. Answers once. */
export const takeSignInNote = (): SignInPurpose | null => {
  const purpose = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return purpose as SignInPurpose | null;
};
