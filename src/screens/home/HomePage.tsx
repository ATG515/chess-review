import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { routes } from "@/config/routes";
import { isMobileDevice } from "@/lib/engine/shared";
import type { TimeClass } from "@/core";
import { showToast } from "@/ui";
import { useFrame } from "../frame";
import {
  gameChecks,
  useCurrentAccount,
  useGameChecks,
  useStartChecks,
} from "../game-checks";
import {
  SaveProgressPopup,
  SaveProgressPrompt,
  useProgress,
  useSavePopup,
} from "../save-progress";
import { usePeriod } from "../period";
import { useSavedGames, useSolved } from "../saved-games";
import { toAccountsKey } from "../sites";
import { saveTimeClass, useTimeClass } from "../time-class";
import { describeHome } from "./describeHome";
import { HomePlaceholder } from "./HomePlaceholder";
import { HomeScreen } from "./HomeScreen";

/** Home with the player's own games. Sends new players to sign in. */
export function HomePage() {
  const { replace } = useRouter();
  const { ready, account, shown } = useCurrentAccount();
  const saved = useSavedGames(shown);
  const solved = useSolved();
  const checks = useGameChecks();
  const period = usePeriod();
  const timeClass = useTimeClass();
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void replace(routes.login);
  }, [isNew, replace]);
  useStartChecks();

  const view =
    account && saved && solved && timeClass !== undefined
      ? describeHome({
          accounts: shown,
          ...saved,
          period,
          timeClass,
          solved,
          // Just after switching, the job may still be about the other account.
          checks:
            toAccountsKey(checks.accounts ?? []) === toAccountsKey(shown)
              ? checks
              : { phase: "idle", collected: 0, toCheck: 0, checked: 0 },
          now: new Date(),
          isMobile: isMobileDevice(),
        })
      : undefined;
  const isReading = view?.kind === "reading";
  useFrame({ title: isReading ? view.tab : undefined });

  const pickKind = async (next: TimeClass) => {
    try {
      await saveTimeClass(next);
    } catch (error) {
      console.error(error);
      showToast({ message: "Couldn’t save that. Try again.", tone: "error" });
      return;
    }
    gameChecks.restart(shown);
  };

  if (!view) return <HomePlaceholder />;
  return (
    <>
      <HomeScreen
        view={view}
        notice={<SaveProgressPrompt />}
        onPickKind={(kind) => void pickKind(kind)}
        onRetry={() => void gameChecks.start(shown)}
      />
      <AskToSave when={isReading && checks.phase === "checking"} />
    </>
  );
}

/** Asks once, during the first check. From then on the games are saved. */
function AskToSave({ when }: { when: boolean }) {
  const popup = useSavePopup(when);
  // Once open it waits for an answer, even if the checks finish first.
  const [isAsking, setIsAsking] = useState(false);
  if (popup.open && !isAsking) setIsAsking(true);
  const { account } = useProgress();
  return (
    <SaveProgressPopup
      open={isAsking && !account}
      onSkip={() => {
        popup.skip();
        setIsAsking(false);
      }}
      returnTo={routes.home}
    />
  );
}
