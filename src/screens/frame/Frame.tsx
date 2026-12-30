import type { NextPage } from "next";
import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from "react";
import { AppShell, type Destination } from "@/ui";
import { useAccountMenu, useLogOut } from "../account";
import { FeedbackDialog, feedbackAvailable } from "../feedback";
import { useMoveSounds } from "../moveSounds";
import { SaveProgressPrompt } from "../save-progress";
import { useSidebar } from "./sidebar";

export interface PageFrame {
  /** The screen's name, for the browser's tab. */
  title: string;
  /** The place in the navigation this screen belongs to. */
  active?: Destination;
  /** It has a board, which gets the room: smaller margins. */
  board?: boolean;
  /** Set to false to leave the tab bar out on phones. */
  tabBar?: boolean;
}

/** A page says which frame it wants. `false` is the whole window, for sign-in. */
export type AppPage<Props = object> = NextPage<Props> & {
  frame: PageFrame | false;
};

const ChangeFrame = createContext<(change?: Partial<PageFrame>) => void>(
  () => {}
);

/**
 * Changes the frame while a screen is open, such as when a game starts. It goes
 * back to the page's own frame when the screen closes.
 */
export function useFrame({ title, active, board, tabBar }: Partial<PageFrame>) {
  const change = useContext(ChangeFrame);
  useLayoutEffect(() => {
    const wanted = { title, active, board, tabBar };
    change(
      Object.fromEntries(
        Object.entries(wanted).filter(([, value]) => value !== undefined)
      )
    );
    return () => change(undefined);
  }, [change, title, active, board, tabBar]);
}

/**
 * Sits in _app, around the page, so the sidebar stays where it is while the
 * screen beside it changes.
 */
export function Frame({
  frame,
  children,
}: {
  frame: AppPage["frame"] | undefined;
  children: ReactNode;
}) {
  const [change, setChange] = useState<Partial<PageFrame>>();
  if (!frame) return children;
  return (
    <ChangeFrame value={setChange}>
      <WithAccount frame={{ ...frame, ...change }}>{children}</WithAccount>
    </ChangeFrame>
  );
}

/** Fills in who is using the app. */
function WithAccount({
  frame,
  children,
}: {
  frame: PageFrame;
  children: ReactNode;
}) {
  useMoveSounds();
  const { logOut, dialog } = useLogOut();
  const menu = useAccountMenu(logOut);
  const sidebar = useSidebar();
  const [isGivingFeedback, setIsGivingFeedback] = useState(false);
  return (
    <AppShell
      {...frame}
      {...menu}
      {...sidebar}
      notice={<SaveProgressPrompt />}
      onFeedback={
        feedbackAvailable ? () => setIsGivingFeedback(true) : undefined
      }
    >
      {children}
      {dialog}
      <FeedbackDialog
        open={isGivingFeedback}
        onClose={() => setIsGivingFeedback(false)}
      />
    </AppShell>
  );
}
