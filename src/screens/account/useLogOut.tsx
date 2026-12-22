import { useRouter } from "next/router";
import { useState } from "react";
import { routes } from "@/config/routes";
import { progress } from "@/lib/progress";
import { Dialog, showToast } from "@/ui";
import { gameChecks } from "../game-checks";
import { useProgress } from "../save-progress";

/** Logs out, and asks first if something would be lost. Render `dialog` too. */
export function useLogOut() {
  const router = useRouter();
  const { account } = useProgress();
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const logOut = async (loseUnsaved = false) => {
    setIsBusy(true);
    try {
      const { unsaved } = await progress.signOut({ loseUnsaved });
      if (unsaved > 0) {
        setIsAsking(true);
        return;
      }
      gameChecks.stop();
      setIsAsking(false);
      await router.push(routes.login);
    } catch (error) {
      console.error(error);
      showToast({ message: "Couldn’t log out. Try again.", tone: "error" });
    } finally {
      setIsBusy(false);
    }
  };

  const dialog = (
    <Dialog
      open={isAsking}
      onClose={() => !isBusy && setIsAsking(false)}
      type="destructive"
      title={account ? "Log out without saving?" : "Log out and lose it all?"}
      body={
        account
          ? "Your latest changes aren’t saved yet and would be lost. To keep them, try again when you’re online."
          : "Your games and practice are only in this browser. Logging out deletes them for good."
      }
      confirm={{
        label: "Log out",
        loading: isBusy,
        onSelect: () => void logOut(true),
      }}
    />
  );
  return { logOut: () => void logOut(), isBusy, dialog };
}
