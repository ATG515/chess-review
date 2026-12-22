import { useEffect } from "react";
import { progress } from "@/lib/progress";
import { showToast } from "@/ui";
import { takeSignInNote } from "./signInNote";

let hasStarted = false;

/**
 * Opens the saved progress when the app starts, finishes a sign-in that Google
 * has just sent back, and says how it went. Mount it once, inside
 * ToastProvider.
 */
export function SignIn() {
  useEffect(() => {
    if (hasStarted) return;
    hasStarted = true;

    const purpose = takeSignInNote();
    void progress.start();
    if (!purpose) return;

    const report = () => {
      const { ready, account, status, signInFailed } = progress.getState();
      if (!ready) return;
      if (signInFailed || !account) {
        showToast({ message: "You aren’t logged in yet", tone: "error" });
      } else if (status === "syncing") {
        return;
      } else if (status === "waiting") {
        showToast({ message: "Logged in. Saving when you’re back online" });
      } else if (purpose === "save") {
        showToast({ message: "Progress saved", tone: "success" });
      }
      stop();
    };
    const stop = progress.watchState(report);
    report();
  }, []);
  return null;
}
