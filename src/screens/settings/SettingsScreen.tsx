import { useRouter } from "next/router";
import { useState } from "react";
import { routes } from "@/config/routes";
import type { ChessAccount } from "@/core";
import { progress } from "@/lib/progress";
import {
  Button,
  Dialog,
  IconButton,
  Menu,
  SettingsRow,
  SettingsSection,
  showToast,
} from "@/ui";
import { clearBrowser, useLogOut } from "../account";
import { gameChecks, removeAccount, useCurrentAccount } from "../game-checks";
import { useGoogleSignIn, useProgress } from "../save-progress";
import { useMoveSounds } from "../moveSounds";
import { SITES } from "../sites";
import { PeriodSetting } from "./PeriodSetting";

type Question = { ask: "remove"; account: ChessAccount } | { ask: "delete" };

export function SettingsScreen() {
  const router = useRouter();
  const { account, accountsAvailable, status } = useProgress();
  const { accounts } = useCurrentAccount();
  const { logOut, isBusy: isLoggingOut, dialog } = useLogOut();
  const { signIn, loading } = useGoogleSignIn(routes.settings);
  const sounds = useMoveSounds();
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
      await removeAccount(chessAccount);
      setIsOpen(false);
      showToast({ message: `${chessAccount.username} removed` });
    }, "Couldn’t remove it. Try again.");

  const deleteAll = () =>
    run(async () => {
      gameChecks.stop();
      await progress.deleteMyData();
      clearBrowser();
      setIsOpen(false);
      await router.push(routes.login);
      showToast({ message: "Your data is deleted" });
    }, "Nothing was deleted. Check your connection and try again.");

  const words = describe(question, accounts);
  const ranOut = status === "signed-out";
  return (
    <div className="mx-auto flex w-full max-w-settings flex-col gap-24 tablet:gap-32">
      <header className="flex items-center gap-12">
        <div className="tablet:hidden">
          <IconButton
            icon="arrow-left"
            label="Back"
            variant="secondary"
            onClick={() =>
              window.history.length > 1
                ? router.back()
                : void router.push(routes.home)
            }
          />
        </div>
        <h1 className="type-label-l text-primary tablet:type-h1">Settings</h1>
      </header>

      <SettingsSection title="Chess accounts">
        {accounts.map((item) => (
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
                  void router.push(
                    `${routes.login}?site=${site}&from=settings`
                  ),
              }))}
            />
          }
        />
      </SettingsSection>

      {accounts.length > 0 && <PeriodSetting />}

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
                  loading={isLoggingOut}
                  onClick={logOut}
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

      <SettingsSection title="Board">
        <SettingsRow
          lead={{ icon: "volume" }}
          title="Move sounds"
          detail={sounds.isOn ? "On" : "Off"}
          action={
            <Button
              size="small"
              label={sounds.isOn ? "Turn off" : "Turn on"}
              onClick={() => sounds.change(!sounds.isOn)}
            />
          }
        />
      </SettingsSection>

      <SettingsSection title="Your data">
        <SettingsRow
          lead={{ icon: "info" }}
          title="Privacy policy"
          detail="What the app keeps, and where"
          action={<Button size="small" label="Read" href={routes.privacy} />}
        />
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

      {dialog}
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
