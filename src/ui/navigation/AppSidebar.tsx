import type { ReactNode } from "react";
import Link from "next/link";
import { APP } from "@/config/app";
import { routes } from "@/config/routes";
import { cx } from "../lib/cx";
import { Logo } from "../logo/Logo";
import type { MenuEntry } from "../menu/Menu";
import { AccountMenu, type Account } from "./AccountMenu";
import { DESTINATIONS, type Destination } from "./destinations";
import { SidebarItem } from "./SidebarItem";

export interface AppSidebarProps {
  active?: Destination;
  /** 72 px wide on analysis and play, so the board gets the room. The screen decides, not the user. */
  collapsed?: boolean;
  account?: Account;
  /** Switch account, settings, sign out. */
  accountItems?: MenuEntry[];
  /** A card above the account, such as "Save your progress". Hidden when collapsed. */
  notice?: ReactNode;
}

export function AppSidebar({
  active,
  collapsed = false,
  account,
  accountItems = [],
  notice,
}: AppSidebarProps) {
  return (
    <nav
      aria-label="Main"
      className={cx(
        "flex h-full flex-col gap-24 border-r border-subtle bg-canvas px-12 py-20",
        collapsed ? "w-sidebar-collapsed" : "w-sidebar-expanded"
      )}
    >
      <Link
        href={routes.home}
        aria-label={`${APP.name}, home`}
        className={cx(
          "w-fit rounded-md focus-ring",
          collapsed ? "mx-8" : "ml-8"
        )}
      >
        <Logo layout={collapsed ? "icon" : "menu"} />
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
      {!collapsed && notice}
      {account && (
        <div className={collapsed ? "grid place-items-center" : undefined}>
          <AccountMenu
            account={account}
            items={accountItems}
            look={collapsed ? "avatar" : "row"}
          />
        </div>
      )}
    </nav>
  );
}
