import Head from "next/head";
import type { ReactNode } from "react";
import { APP } from "@/config/app";
import type { MenuEntry } from "../menu/Menu";
import type { Account } from "../navigation/AccountMenu";
import { AppSidebar } from "../navigation/AppSidebar";
import type { Destination } from "../navigation/destinations";
import { PhoneTabBar } from "../navigation/PhoneTabBar";

export interface AppShellProps {
  /** Shown in the browser's tab, before the app's name. */
  title: string;
  active?: Destination;
  /** For screens with a board, so it gets the room. */
  collapsed?: boolean;
  account?: Account;
  accountItems?: MenuEntry[];
  /** A card above the account in the open sidebar. */
  notice?: ReactNode;
  children: ReactNode;
}

/** The frame around every signed-in screen: sidebar from 768 px, tab bar on phones. */
export function AppShell({
  title,
  active,
  collapsed = false,
  account,
  accountItems,
  notice,
  children,
}: AppShellProps) {
  const navigation = { active, account, accountItems };
  return (
    <div
      className="min-h-dvh app-surface tablet:flex"
      data-collapsed={collapsed || undefined}
    >
      <Head>
        <title>{`${title} · ${APP.name}`}</title>
      </Head>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-8 focus:left-8 focus:z-20 focus:rounded-md focus:bg-ink focus:px-16 focus:py-12 focus:type-label-m focus:text-on-ink"
      >
        Skip to content
      </a>
      <div className="sticky top-0 hidden h-dvh shrink-0 tablet:block">
        <AppSidebar {...navigation} collapsed={collapsed} notice={notice} />
      </div>
      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 flex-1 px-page-margin pt-page-margin pb-128 outline-none tablet:pb-page-margin"
      >
        {children}
      </main>
      <div className="fixed inset-x-16 z-10 above-home-bar tablet:hidden">
        <PhoneTabBar {...navigation} />
      </div>
    </div>
  );
}
