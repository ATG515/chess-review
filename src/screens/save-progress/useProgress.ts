import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { progress } from "@/lib/progress";
import { showToast } from "@/ui";
import { noteSignIn } from "./signInNote";

/** Who is logged in, and whether everything is saved. */
export const useProgress = () =>
  useSyncExternalStore(
    progress.watchState,
    progress.getState,
    progress.getState
  );

/** Goes to Google and comes back to `returnTo`. */
export function useGoogleSignIn(
  returnTo: string,
  purpose: "save" | "log-in" = "save"
) {
  const [loading, setLoading] = useState(false);

  // Pressing Back on Google's page can bring this page back as it was left.
  useEffect(() => {
    const stop = (event: PageTransitionEvent) =>
      event.persisted && setLoading(false);
    window.addEventListener("pageshow", stop);
    return () => window.removeEventListener("pageshow", stop);
  }, []);

  const signIn = useCallback(async () => {
    setLoading(true);
    noteSignIn(purpose);
    try {
      await progress.signInWithGoogle(returnTo);
    } catch {
      setLoading(false);
      showToast({
        message: "Google isn’t answering. Check your connection.",
        tone: "error",
      });
    }
  }, [purpose, returnTo]);

  return { signIn, loading };
}

/** A yes-or-no setting. Undefined until it has been read. */
export function useFlag(name: string) {
  const [value, setValue] = useState<boolean>();
  useEffect(() => {
    let isCurrent = true;
    const read = () =>
      progress.getSetting<boolean>(name).then(
        (saved) => isCurrent && setValue(saved ?? false),
        // Without storage nothing can be kept, so don't offer to.
        () => isCurrent && setValue(true)
      );
    void read();
    const stop = progress.subscribe((ids) => void (ids.length || read()));
    return () => {
      isCurrent = false;
      stop();
    };
  }, [name]);

  const turnOn = useCallback(() => {
    setValue(true);
    void progress.saveSetting(name, true).catch(console.error);
  }, [name]);
  return [value, turnOn] as const;
}
