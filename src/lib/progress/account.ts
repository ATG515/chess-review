import type { SupabaseClient } from "@supabase/supabase-js";
import { RemoteProgress, SupabaseProgress } from "./remote";
import { Account } from "./types";

/** Signing in and out. The tests use a stand-in for the Supabase one. */
export interface AccountService {
  /**
   * The signed-in account, if any. It also finishes a sign-in when Google has
   * just sent the player back.
   */
  current(): Promise<Account | undefined>;
  /** Leaves the page for Google, which then returns to `returnTo`. */
  signInWithGoogle(returnTo: string): Promise<void>;
  signOut(): Promise<void>;
  /** Removes the account and everything in it. */
  deleteAccount(): Promise<void>;
  /** False once the account has been deleted, here or on another device. */
  exists(): Promise<boolean>;
  /** Calls back when the sign-in changes, in this tab or another one. */
  onChange(listener: (account: Account | undefined) => void): () => void;
  progress: RemoteProgress;
}

/** Where Supabase keeps the sign-in in this browser. */
const STORAGE_KEY = "chess-review-sign-in";

/** What Google's answer adds to the address. */
const RETURN_PARAMS = ["code", "error", "error_code", "error_description"];

/**
 * Whether there is a sign-in to pick up. Without one, the Supabase library
 * isn't downloaded at all.
 */
export const hasSignIn = () =>
  localStorage.getItem(STORAGE_KEY) !== null || isReturningFromSignIn();

/** Supabase notes a secret here before leaving, to match with the answer. */
export const isReturningFromSignIn = () =>
  localStorage.getItem(`${STORAGE_KEY}-code-verifier`) !== null &&
  new URLSearchParams(location.search).has("code");

/**
 * True if Google just sent the player back without signing them in, such as
 * after pressing Cancel. Tidies the address, so it only answers true once.
 */
export const takeSignInError = () => {
  const url = new URL(location.href);
  if (!url.searchParams.has("error_code") && !url.searchParams.has("error")) {
    return false;
  }
  RETURN_PARAMS.forEach((name) => url.searchParams.delete(name));
  // Supabase repeats the error after the "#".
  if (url.hash.startsWith("#error")) url.hash = "";
  history.replaceState(history.state, "", url);
  return true;
};

/** Whether the Supabase project accepts Google sign-ins. Anyone may ask. */
export const isGoogleOn = async (url: string, key: string) => {
  const response = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: key },
  });
  if (!response.ok) return false;
  const settings: { external?: { google?: boolean } } = await response.json();
  return settings.external?.google === true;
};

const toAccount = (user?: { id: string; email?: string } | null) =>
  user ? { id: user.id, email: user.email } : undefined;

export const connectAccounts = async (
  url: string,
  key: string
): Promise<AccountService> => {
  const { createClient } = await import("@supabase/supabase-js");
  return new SupabaseAccounts(
    createClient(url, key, {
      auth: { flowType: "pkce", storageKey: STORAGE_KEY },
    })
  );
};

class SupabaseAccounts implements AccountService {
  readonly progress: RemoteProgress;

  constructor(private readonly client: SupabaseClient) {
    this.progress = new SupabaseProgress(client);
  }

  async current() {
    const { data } = await this.client.auth.getSession();
    return toAccount(data.session?.user);
  }

  async signInWithGoogle(returnTo: string) {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: new URL(returnTo, location.origin).href,
        // Lets someone with several Google accounts pick, every time.
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) throw error;
  }

  async signOut() {
    // "local" leaves the player signed in on their other devices. It clears
    // this browser even if Supabase can't be reached.
    await this.client.auth.signOut({ scope: "local" });
  }

  async deleteAccount() {
    await this.client.rpc("delete_my_data").throwOnError();
  }

  async exists() {
    const { error } = await this.client.auth.getUser();
    return error?.code !== "user_not_found";
  }

  onChange(listener: (account: Account | undefined) => void) {
    const { data } = this.client.auth.onAuthStateChange((_, session) => {
      // Supabase holds a lock during this call, so using it here would hang.
      setTimeout(() => listener(toAccount(session?.user)));
    });
    return () => data.subscription.unsubscribe();
  }
}
