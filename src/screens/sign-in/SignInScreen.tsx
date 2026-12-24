import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { routes } from "@/config/routes";
import { Button, IconButton, Logo, showToast } from "@/ui";
import { cx } from "../cx";
import {
  addAccount,
  gameChecks,
  readCurrentAccount,
  useCurrentAccount,
} from "../game-checks";
import { type Period, savePeriod } from "../period";
import { useGoogleSignIn, useProgress } from "../save-progress";
import { isSite, type Site } from "../sites";
import { Artwork } from "./Artwork";
import { ConfirmStep } from "./ConfirmStep";
import { PeriodStep } from "./PeriodStep";
import { StartStep } from "./StartStep";
import { useFirstGames } from "./useFirstGames";
import { type PlayerFound, UsernameStep } from "./UsernameStep";

const STEPS = ["start", "username", "confirm", "period"] as const;
type Step = (typeof STEPS)[number];

/**
 * The steps are in the address, so the browser's Back button works:
 * /login, /login?site=lichess, /login?site=lichess&player=ann, and &ask=period
 * `from` says where the first Back leads, that Google sent them, or that they
 * are adding another account.
 */
export function SignInScreen() {
  const router = useRouter();
  // The address is only known in the browser, so the first draw leaves it out.
  const isReady = useIsInBrowser() && router.isReady;
  const site = isSite(router.query.site) ? router.query.site : undefined;
  const player = String(router.query.player ?? "");
  const from = router.query.from;
  const isAdding = from === "add";
  const [found, setFound] = useState<PlayerFound>();

  const isFound =
    found?.player.site === site &&
    found?.player.username.toLowerCase() === player.toLowerCase();
  const step: Step = !site
    ? "start"
    : found && player && isFound
      ? router.query.ask === "period"
        ? "period"
        : "confirm"
      : "username";

  const [shown, setShown] = useState({ step, isBack: false });
  if (shown.step !== step) {
    const isBack = STEPS.indexOf(step) < STEPS.indexOf(shown.step);
    setShown({ step, isBack });
  }

  const go = (query: { site?: Site; player?: string; ask?: "period" }) =>
    router.push(
      { pathname: routes.login, query: { ...query, ...(from && { from }) } },
      undefined,
      { shallow: true }
    );
  const goBack = () => {
    if (step === "period") return go({ site, player });
    if (step === "confirm") return go({ site });
    if (from === "settings") return router.push(routes.settings);
    if (isAdding) return go({});
    return router.push(routes.login, undefined, { shallow: true });
  };

  const { accountsAvailable, account: login } = useProgress();
  const { signIn } = useGoogleSignIn(`${routes.login}?from=google`, "log-in");
  const isLoggingIn = useWhoIsHere(router, step, from);

  const first = useFirstGames(found);
  const { accounts } = useCurrentAccount();

  const confirm = async (period: Period) => {
    if (found?.status !== "found") return;
    const { player: profile, start } = found;
    const { username } = profile;
    await savePeriod(period);
    await addAccount({
      site: profile.site,
      username,
      profile,
    });
    gameChecks.start([{ site: profile.site, username }], {
      found: { player: profile, start, loaded: first },
    });
    await router.push(routes.home);
  };

  return (
    <div className="relative flex min-h-dvh app-surface flex-col">
      <Artwork framed={step !== "start"} />
      {isReady && (
        <main className="relative flex flex-1 flex-col px-20 pt-20 pb-12 tablet:px-48 tablet:pt-40 tablet:pb-40 desktop:w-1/2">
          <div className={cx(step !== "start" && "hidden tablet:block")}>
            <Logo on={step === "start" ? "lime" : "light"} />
          </div>
          <div
            key={step}
            className={cx(
              "flex flex-1 flex-col transition motion-panel starting:opacity-0 tablet:mx-auto tablet:w-full tablet:max-w-dialog",
              shown.isBack
                ? "starting:-translate-x-24"
                : "starting:translate-x-24"
            )}
          >
            {/* Shrinks on a short window, so the buttons stay in view. */}
            <div className="hidden max-h-128 min-h-32 flex-1 tablet:block" />
            {step === "start" ? (
              <StartStep
                onSite={(next) => go({ site: next })}
                onGoogle={
                  accountsAvailable && !login && !isAdding ? signIn : undefined
                }
                isLoggingIn={isLoggingIn}
                onBack={
                  isAdding
                    ? () =>
                        window.history.length > 1
                          ? router.back()
                          : void router.push(routes.home)
                    : undefined
                }
              />
            ) : (
              <div className="flex flex-col gap-24 tablet:gap-28">
                <BackButton onClick={goBack} />
                {step === "username" && site && (
                  <UsernameStep
                    key={site}
                    site={site}
                    initialUsername={player || (found?.player.username ?? "")}
                    onFound={(result) => {
                      setFound(result);
                      void go({ site, player: result.player.username });
                    }}
                  />
                )}
                {step === "confirm" && found && (
                  <ConfirmStep
                    result={found}
                    onResult={setFound}
                    onConfirm={() => void go({ site, player, ask: "period" })}
                    onOther={() => {
                      setFound(undefined);
                      void go({ site });
                    }}
                  />
                )}
                {step === "period" && (
                  <PeriodStep
                    first={first}
                    isAdding={accounts.length > 0}
                    onConfirm={confirm}
                  />
                )}
              </div>
            )}
          </div>
          {step === "start" && (
            <p className="pt-8 text-center type-caption text-on-signal tablet:mx-auto tablet:mt-auto tablet:w-full tablet:max-w-dialog tablet:pt-32 tablet:text-left">
              <span className="hidden tablet:inline">
                We never ask for your Chess.com password.{" "}
              </span>
              <Link
                href={routes.privacy}
                className="hit-area rounded-sm underline underline-offset-2 focus-ring"
              >
                Privacy policy
              </Link>
            </p>
          )}
        </main>
      )}
    </div>
  );
}

const neverChanges = () => () => undefined;
const useIsInBrowser = () =>
  useSyncExternalStore(
    neverChanges,
    () => true,
    () => false
  );

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <>
      <div className="mb-12 tablet:hidden">
        <IconButton
          icon="arrow-left"
          label="Back"
          variant="secondary"
          onClick={onClick}
        />
      </div>
      <div className="-ml-12 hidden tablet:block">
        <Button
          variant="ghost"
          size="small"
          label="Back"
          leadingIcon="arrow-left"
          onClick={onClick}
        />
      </div>
    </>
  );
}

/**
 * Sends people who are already set up on to Home. Those Google just sent, with
 * no chess account yet, stay to choose one. True while that is being found out.
 */
function useWhoIsHere(
  router: ReturnType<typeof useRouter>,
  step: Step,
  from: unknown
): boolean {
  const isFromGoogle = from === "google";
  const isAdding = from === "add";
  const { ready, account, status } = useProgress();
  const isLoggedIn = account !== undefined;
  // After logging in, wait for the account's own chess accounts to arrive.
  const isSyncing = !ready || (isLoggedIn && status === "syncing");

  const { account: chessAccount } = useCurrentAccount();
  const hasChessAccount = chessAccount !== undefined;

  useEffect(() => {
    if (!router.isReady || step !== "start" || !ready || isAdding) return;
    if (hasChessAccount) {
      void router.replace(routes.home);
      return;
    }
    if (!isFromGoogle || isSyncing) return;

    let isCurrent = true;
    const decide = async () => {
      // What just arrived is saved, but `useCurrentAccount` may not have it yet.
      const saved = await readCurrentAccount().catch(() => undefined);
      if (!isCurrent || saved?.account) return;
      if (isLoggedIn) {
        showToast({
          message: "Logged in. Now choose where you play",
          tone: "success",
        });
      }
      await router.replace(routes.login, undefined, { shallow: true });
    };
    void decide();
    return () => {
      isCurrent = false;
    };
  }, [
    router,
    step,
    ready,
    isSyncing,
    isLoggedIn,
    hasChessAccount,
    isFromGoogle,
    isAdding,
  ]);

  return isFromGoogle;
}
