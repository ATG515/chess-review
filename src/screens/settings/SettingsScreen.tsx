import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import type { ChessAccount } from "@/core";
import { type LinkedAccount, progress } from "@/lib/progress";
import {
  Button,
  Dialog,
  Menu,
  SettingsRow,
  SettingsSection,
  showToast,
} from "@/ui";
import { gameChecks } from "../game-checks";
import { useGoogleSignIn, useProgress } from "../save-progress";
import { SITES } from "../sites";

type Question =
  | { ask: "remove"; account: ChessAccount }
  | { ask: "log-out"; unsaved: number }
  | { ask: "delete" };

export function SettingsScreen() {
  const router = useRouter();
  const { account, accountsAvailable, status } = useProgress();
  const [accounts, reload] = useChessAccounts();
  const { signIn, loading } = useGoogleSignIn("/settings");
  const [question, setQuestion] = useState<Question>();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  // The words stay while the dialog fades out.
  const ask = (next: Question) => {
    setQuestion(next);
    setIsOpen(true);
  };

  const run = async (work: () => Promise<unknown>, problem: string) => {
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      console.error(error);
      showToast({ message: problem, tone: "error" });
      setIsOpen(false);
    } finally {
      setIsBusy(false);
    }
  };

  const remove = (chessAccount: ChessAccount) =>
    run(async () => {
      gameChecks.stop();
      await progress.removeChessAccount(chessAccount);
      await reload();
      setIsOpen(false);
      showToast({ message: `${chessAccount.username} removed` });
    }, "Couldn’t remove it. Try again.");

  const logOut = (loseUnsaved: boolean) =>
    run(async () => {
      gameChecks.stop();
      const { unsaved } = await progress.signOut({ loseUnsaved });
      if (unsaved > 0) return ask({ ask: "log-out", unsaved });
      await router.push("/login");
    }, "Couldn’t log out. Try again.");

  const deleteAll = () =>
    run(async () => {
      gameChecks.stop();
      await progress.deleteMyData();
      await router.push("/login");
      showToast({ message: "Your data is deleted" });
    }, "Nothing was deleted. Check your connection and try again.");

  const words = describe(question, accounts ?? []);
  const ranOut = status === "signed-out";
  return (
    <div className="flex w-full max-w-settings flex-col gap-32">
      <h1 className="hidden type-h1 text-primary tablet:block">Settings</h1>

      <SettingsSection title="Chess accounts">
        {accounts?.map((item) => (
          <SettingsRow
            key={`${item.site}:${item.username}`}
            lead={{ player: item.username }}
            title={item.username}
            detail={SITES[item.site].name}
            action={
              <Button
                variant="ghost"
                size="small"
                label="Remove"
                onClick={() => ask({ ask: "remove", account: item })}
              />
            }
          />
        ))}
        <SettingsRow
          lead={{ icon: "plus" }}
          title="Add an account"
          action={
            <Menu
              align="end"
              trigger={<Button size="small" label="Add" />}
              items={(["chesscom", "lichess"] as const).map((site) => ({
                label: SITES[site].name,
                onSelect: () =>
                  void router.push(`/login?site=${site}&from=settings`),
              }))}
            />
          }
        />
      </SettingsSection>

      {(account || accountsAvailable) && (
        <SettingsSection title="Log in">
          <SettingsRow
            lead={{ letter: "G" }}
            title="Google"
            detail={
              account
                ? (account.email ?? "Logged in")
                : ranOut
                  ? "Log in again to keep saving"
                  : "Keep your progress on every device"
            }
            action={
              account ? (
                <Button
                  size="small"
                  label="Log out"
                  loading={isBusy && !isOpen}
                  onClick={() => void logOut(false)}
                />
              ) : (
                <Button
                  size="small"
                  label="Log in"
                  loading={loading}
                  onClick={() => void signIn()}
                />
              )
            }
          />
        </SettingsSection>
      )}

      <SettingsSection title="Your data">
        <SettingsRow
          lead={{ icon: "x-circle" }}
          title="Delete my data"
          action={
            <Button
              variant="danger"
              size="small"
              label="Delete"
              onClick={() => ask({ ask: "delete" })}
            />
          }
        />
      </SettingsSection>

      {question && (
        <Dialog
          open={isOpen}
          onClose={() => !isBusy && setIsOpen(false)}
          type="destructive"
          title={words.title}
          body={words.body}
          confirm={{
            label: words.action,
            loading: isBusy,
            onSelect: () => {
              if (question.ask === "remove") void remove(question.account);
              else if (question.ask === "log-out") void logOut(true);
              else void deleteAll();
            },
          }}
        />
      )}
    </div>
  );
}

function describe(
  question: Question | undefined,
  accounts: ChessAccount[]
): { title: string; body: string; action: string } {
  switch (question?.ask) {
    case "remove": {
      const { site, username } = question.account;
      return {
        title: `Remove ${username}?`,
        body: `Its games and results go from here. Your ${SITES[site].name} account stays as it is.`,
        action: "Remove",
      };
    }
    case "log-out":
      return {
        title: "Log out without saving?",
        body: `${question.unsaved === 1 ? "1 change isn’t" : `${question.unsaved} changes aren’t`} saved yet and would be lost. Try again when you’re online to keep them.`,
        action: "Log out",
      };
    default: {
      const sites = [...new Set(accounts.map(({ site }) => SITES[site].name))];
      const stays = sites.length
        ? ` Your ${sites.join(" and ")} account${sites.length > 1 ? "s stay as they are" : " stays as it is"}.`
        : "";
      return {
        title: "Delete my data?",
        body: `Your saved games and practice go for good.${stays}`,
        action: "Delete",
      };
    }
  }
}

function useChessAccounts() {
  const [accounts, setAccounts] = useState<LinkedAccount[]>();
  const reload = useCallback(
    () => progress.listChessAccounts().then(setAccounts, console.error),
    []
  );
  useEffect(() => {
    void reload();
    // An empty list means the account was switched or fetched.
    return progress.subscribe(() => void reload());
  }, [reload]);
  return [accounts, reload] as const;
}
