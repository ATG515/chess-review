import { useRouter } from "next/router";
import { SaveProgressCard, SaveProgressDialog } from "@/ui";
import { useFlag, useGoogleSignIn, useProgress } from "./useProgress";

/** The quiet card. It shows itself only to someone whose progress isn't saved. */
export function SaveProgressPrompt() {
  const { asPath } = useRouter();
  const { ready, accountsAvailable, account, status } = useProgress();
  const [isClosed, close] = useFlag("saveCardClosed");
  const { signIn, loading } = useGoogleSignIn(asPath);

  const ranOut = status === "signed-out";
  if (!ready || !accountsAvailable || account) return null;
  if (isClosed !== false && !ranOut) return null;
  return (
    <SaveProgressCard
      title={ranOut ? "Log in again to keep saving" : undefined}
      loading={loading}
      onContinue={signIn}
      onClose={close}
    />
  );
}

/** Whether to ask during the first load, and what to do with the answer. */
export function useSavePopup(when: boolean) {
  const { ready, accountsAvailable, account } = useProgress();
  const [isSkipped, skip] = useFlag("savePromptSkipped");
  return {
    open: when && ready && accountsAvailable && !account && isSkipped === false,
    skip,
  };
}

export function SaveProgressPopup({
  open,
  onSkip,
  returnTo,
}: {
  open: boolean;
  onSkip: () => void;
  returnTo: string;
}) {
  const { signIn, loading } = useGoogleSignIn(returnTo);
  return (
    <SaveProgressDialog
      open={open}
      loading={loading}
      onContinue={signIn}
      onClose={onSkip}
    />
  );
}
