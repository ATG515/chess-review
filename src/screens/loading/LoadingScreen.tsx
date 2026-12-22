import { useRouter } from "next/router";
import { type ReactNode, useEffect, useState } from "react";
import { routes } from "@/config/routes";
import {
  Avatar,
  Button,
  GameDots,
  Glow,
  Headline,
  Logo,
  type Step,
  StepList,
} from "@/ui";
import {
  gameChecks,
  removeAccount,
  useCurrentAccount,
  type GameChecksState,
  useGameChecks,
} from "../game-checks";
import { useRetryWait } from "../retryWait";
import { SaveProgressPopup, useProgress, useSavePopup } from "../save-progress";
import { SITES } from "../sites";

/** Long enough to see the last dot fill. */
const LAST_LOOK_MS = 600;

export function LoadingScreen() {
  const router = useRouter();
  const state = useGameChecks();
  const { phase, account } = state;
  useStart(router);

  // From here on the games are saved, so leaving for Google loses nothing.
  const popup = useSavePopup(phase === "checking" || phase === "finishing");
  // Once open it waits for an answer, even if the checks finish first.
  const [isAsking, setIsAsking] = useState(false);
  if (popup.open && !isAsking) setIsAsking(true);
  const { account: login } = useProgress();
  const isPopupOpen = isAsking && !login;

  useEffect(() => {
    if (phase !== "done" || isPopupOpen) return;
    const timer = setTimeout(
      () => void router.replace(routes.home),
      LAST_LOOK_MS
    );
    return () => clearTimeout(timer);
  }, [phase, isPopupOpen, router]);

  const site = SITES[account?.site ?? "chesscom"].name;
  return (
    <div className="relative flex min-h-dvh app-surface flex-col overflow-hidden bg-ink">
      <Glow />
      <header className="relative hidden items-center justify-between px-48 pt-40 tablet:flex">
        <Logo on="dark" />
        {account && (
          <p className="flex items-center gap-8 type-label-m text-on-ink">
            {account.username}
            <Avatar name={account.username} />
          </p>
        )}
      </header>
      <main className="relative flex flex-1 flex-col items-center px-20 pt-64 pb-32 tablet:pt-48">
        {phase === "not-answering" ? (
          <NotAnswering state={state} site={site} />
        ) : phase === "failed" ? (
          <Failed state={state} />
        ) : (
          <Working state={state} />
        )}
      </main>
      <SaveProgressPopup
        open={isPopupOpen}
        onSkip={() => {
          popup.skip();
          setIsAsking(false);
        }}
        returnTo={routes.loading}
      />
    </div>
  );
}

/** Someone may open this address directly, or come back from Google to it. */
function useStart(router: ReturnType<typeof useRouter>) {
  const { ready } = useProgress();
  const current = useCurrentAccount();
  useEffect(() => {
    if (!ready || !current.ready || gameChecks.getState().account) return;
    if (current.account) gameChecks.start(current.account);
    else void router.replace(routes.login);
  }, [ready, current, router]);
}

const isCollected = ({ phase }: GameChecksState) =>
  phase === "checking" || phase === "finishing" || phase === "done";

function Working({ state }: { state: GameChecksState }) {
  const { account, collected, checked, toCheck, phase } = state;
  const collecting = !isCollected(state);
  const steps: Step[] = [
    {
      label: account ? "Found your account" : "Finding your account",
      state: account ? "done" : "active",
      value: account?.username,
    },
    collecting
      ? {
          label: "Collecting your games",
          state: account ? "active" : "waiting",
          value: collected ? `${collected} so far` : undefined,
        }
      : {
          label: "Collected your games",
          state: "done",
          value: String(collected),
        },
    phase === "finishing" || phase === "done"
      ? { label: "Checked every move", state: "done", value: String(checked) }
      : {
          label: "Checking every move",
          state: phase === "checking" ? "active" : "waiting",
          value: phase === "checking" ? `${checked} of ${toCheck}` : undefined,
        },
    phase === "done"
      ? { label: "Found where your games turn", state: "done" }
      : {
          label: "Finding where your games turn",
          state: phase === "finishing" ? "active" : "waiting",
        },
  ];

  return (
    <>
      <div className="flex w-full flex-col gap-36 tablet:w-fit tablet:gap-44">
        <PhaseHeadline
          first={collecting ? "Collecting" : "Checking"}
          second={collecting ? "your games." : "every move."}
        />
        <GameDots
          label={collecting ? "Games collected" : "Games checked"}
          total={collecting ? undefined : toCheck}
          collected={collecting ? collected : toCheck}
          checked={collecting ? 0 : checked}
        />
        <StepList steps={steps} />
      </div>
      {!collecting && (
        <div className="mt-auto w-full pt-32 transition motion-panel starting:opacity-0 tablet:mt-0 tablet:w-fit tablet:pt-44">
          <div className="tablet:hidden">
            <Button
              size="large"
              label="Look around while we finish"
              href={routes.home}
              fullWidth
            />
          </div>
          <div className="hidden tablet:block">
            <Button label="Look around while we finish" href={routes.home} />
          </div>
        </div>
      )}
    </>
  );
}

/** Announced when it changes, and it moves in rather than swapping. */
function PhaseHeadline({ first, second }: { first: string; second: string }) {
  return (
    <div aria-live="polite">
      <div
        key={first}
        className="transition motion-panel starting:translate-y-12 starting:opacity-0"
      >
        <Headline first={first} second={second} on="ink" align="center" />
      </div>
    </div>
  );
}

function NotAnswering({
  state,
  site,
}: {
  state: GameChecksState;
  site: string;
}) {
  const router = useRouter();
  const { account, collected, retryAt } = state;
  const wait = useRetryWait(retryAt);

  const changePlayer = async () => {
    gameChecks.stop();
    if (account) await removeAccount(account);
    await router.push(`${routes.login}?site=${account?.site ?? "chesscom"}`);
  };

  return (
    <>
      <div className="flex w-full flex-col gap-36 tablet:w-fit tablet:gap-44">
        <PhaseHeadline first={site} second="isn’t answering." />
        <GameDots label="Games collected" collected={collected} />
        <p className="text-center type-body-m text-on-ink-muted tablet:type-body-l">
          {collected > 0 && `We have ${collected} of your games. `}
          Try again {wait ?? "now"}.
        </p>
      </div>
      <Actions
        first={
          <Button
            variant="primary"
            size="large"
            label="Try again"
            fullWidth
            disabled={wait !== undefined}
            onClick={() => account && gameChecks.start(account)}
          />
        }
        second={
          <Button
            size="large"
            label="Use another username"
            fullWidth
            onClick={() => void changePlayer()}
          />
        }
      />
    </>
  );
}

function Failed({ state: { account, collected } }: { state: GameChecksState }) {
  return (
    <>
      <div className="flex w-full flex-col gap-36 tablet:w-fit tablet:gap-44">
        <PhaseHeadline first="We couldn’t" second="check your games." />
        <p className="text-center type-body-m text-on-ink-muted tablet:type-body-l">
          {collected > 0
            ? "Your games are saved. Try again, or look around without the results."
            : "Try again, or use another browser."}
        </p>
      </div>
      <Actions
        first={
          <Button
            variant="primary"
            size="large"
            label="Try again"
            fullWidth
            onClick={() => account && gameChecks.start(account)}
          />
        }
        second={
          <Button
            size="large"
            label="Look around"
            href={routes.home}
            fullWidth
          />
        }
      />
    </>
  );
}

function Actions({ first, second }: { first: ReactNode; second: ReactNode }) {
  return (
    <div className="mt-auto flex w-full flex-col gap-8 pt-32 tablet:mt-0 tablet:w-fit tablet:flex-row tablet:gap-12 tablet:pt-44">
      <div>{first}</div>
      <div>{second}</div>
    </div>
  );
}
