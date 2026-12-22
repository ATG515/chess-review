import type { NextPage } from "next";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { AppShell, type Destination } from "@/ui";
import { useAccountMenu, useLogOut } from "../account";
import { SaveProgressPrompt } from "../save-progress";

export interface PageFrame {
  /** The screen's name, for the browser's tab. */
  title: string;
  /** The place in the navigation this screen belongs to. */
  active?: Destination;
  /** Give the room to a board. */
  collapsed?: boolean;
}

/** A page says which frame it wants. `false` is the whole window, for sign-in. */
export type AppPage<Props = object> = NextPage<Props> & {
  frame: PageFrame | false | "classic";
};

const Classic = dynamic(() => import("@/sections/layout/Classic"));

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
  if (frame === "classic") return <Classic>{children}</Classic>;
  if (!frame) return children;
  return <WithAccount frame={frame}>{children}</WithAccount>;
}

/** Fills in who is using the app. */
function WithAccount({
  frame,
  children,
}: {
  frame: PageFrame;
  children: ReactNode;
}) {
  const { logOut, dialog } = useLogOut();
  const menu = useAccountMenu(logOut);
  return (
    <AppShell {...frame} {...menu} notice={<SaveProgressPrompt />}>
      {children}
      {dialog}
    </AppShell>
  );
}
