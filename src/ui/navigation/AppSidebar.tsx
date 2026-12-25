import type { ReactNode } from "react";
import Link from "next/link";
import { APP } from "@/config/app";
import { routes } from "@/config/routes";
import { Logo } from "../logo/Logo";
import type { MenuEntry } from "../menu/Menu";
import { AccountMenu, type Account } from "./AccountMenu";
import { DESTINATIONS, type Destination } from "./destinations";
import { SidebarItem } from "./SidebarItem";

export interface AppSidebarProps {
  active?: Destination;
  /** Only the icons are in view. Its width comes from the App shell. */
  collapsed?: boolean;
  account?: Account;
  /** Switch account, settings, sign out. */
  accountItems?: MenuEntry[];
  /** A card above the account, such as "Save your progress". Hidden when only the icons are in view. */
  notice?: ReactNode;
  /** Shows "Give feedback" above the account. */
  onFeedback?: () => void;
}

export function AppSidebar({
  active,
  collapsed = false,
  account,
  accountItems = [],
  notice,
  onFeedback,
}: AppSidebarProps) {
  return (
    <nav
      aria-label="Main"
      className="sidebar flex h-full flex-col gap-24 overflow-x-clip border-r border-subtle bg-canvas px-12 py-20"
    >
      <Link
        href={routes.home}
        aria-label={`${APP.name}, home`}
        className="relative mx-8 rounded-md focus-ring"
      >
        {/* The same icon twice, so the name can fade in and out beside it. */}
        <Logo layout="icon" />
        <span className="absolute inset-y-0 left-0 sidebar-word">
          <Logo layout="menu" />
        </span>
      </Link>
      <ul className="flex flex-1 flex-col gap-2">
        {DESTINATIONS.map(({ id, label, icon, href }) => (
          <li key={id}>
            <SidebarItem
              label={label}
              icon={icon}
              href={href}
              active={id === active}
              collapsed={collapsed}
            />
          </li>
        ))}
      </ul>
      {notice && <div className="sidebar-notice">{notice}</div>}
      <div className="flex flex-col gap-8">
        {onFeedback && (
          <SidebarItem
            label="Give feedback"
            icon="message"
            onSelect={onFeedback}
            collapsed={collapsed}
          />
        )}
        {account && (
          <AccountMenu account={account} items={accountItems} look="row" />
        )}
      </div>
    </nav>
  );
}
