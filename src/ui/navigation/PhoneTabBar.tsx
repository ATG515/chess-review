import Link from "next/link";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import type { MenuEntry } from "../menu/Menu";
import { AccountMenu, type Account } from "./AccountMenu";
import { DESTINATIONS, type Destination } from "./destinations";

export interface PhoneTabBarProps {
  active?: Destination;
  account?: Account;
  accountItems?: MenuEntry[];
}

/** The page keeps its content clear of the bar and places it at the bottom. */
export function PhoneTabBar({
  active,
  account,
  accountItems = [],
}: PhoneTabBarProps) {
  return (
    <nav
      aria-label="Main"
      className="flex h-64 items-center gap-4 rounded-2xl bg-ink p-6 shadow-elevation-3"
    >
      <ul className="flex flex-1 justify-between gap-4">
        {DESTINATIONS.map(({ id, label, shortLabel, icon, href }) => {
          const isActive = id === active;
          return (
            <li key={id} className={isActive ? "flex-1" : undefined}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                className={cx(
                  "flex h-52 min-w-52 items-center justify-center gap-8 rounded-lg type-label-m whitespace-nowrap focus-ring transition-colors motion-fast",
                  isActive
                    ? "bg-signal px-12 text-on-signal"
                    : "text-on-ink wash-ink"
                )}
              >
                <Icon name={icon} />
                {isActive && shortLabel}
              </Link>
            </li>
          );
        })}
      </ul>
      {account && (
        <span className="grid size-52 place-items-center">
          <AccountMenu account={account} items={accountItems} look="avatar" />
        </span>
      )}
    </nav>
  );
}
