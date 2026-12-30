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
  /** Adds "Give feedback" to the account's menu. */
  onFeedback?: () => void;
}

/** At the end of the menu, but above the last group, which is logging out. */
const withFeedback = (
  items: MenuEntry[],
  onSelect: () => void
): MenuEntry[] => {
  const divider = items.lastIndexOf("divider");
  const end = divider < 0 ? items.length : divider;
  return [
    ...items.slice(0, end),
    { label: "Give feedback", icon: "message", onSelect },
    ...items.slice(end),
  ];
};

/** The page keeps its content clear of the bar and places it at the bottom. */
export function PhoneTabBar({
  active,
  account,
  accountItems = [],
  onFeedback,
}: PhoneTabBarProps) {
  return (
    <nav
      aria-label="Main"
      className="flex h-64 items-center gap-4 rounded-2xl bg-ink p-6 shadow-elevation-3"
    >
      <ul className="tab-places flex min-w-0 flex-1 justify-between gap-2">
        {DESTINATIONS.map(({ id, label, shortLabel, icon, href }) => {
          const isActive = id === active;
          return (
            <li
              key={id}
              // The others give way, so that the longest name fits on a phone
              // of 390 px. On a narrower one, the icons have to do.
              className={isActive ? "shrink-0 grow" : "min-w-40 basis-52"}
            >
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                className={cx(
                  "flex h-52 items-center justify-center gap-8 rounded-lg type-label-m whitespace-nowrap focus-ring transition-colors motion-fast",
                  isActive
                    ? "bg-signal px-8 text-on-signal"
                    : "text-on-ink wash-ink"
                )}
              >
                <Icon name={icon} />
                {isActive && <span className="tab-name">{shortLabel}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      {account && (
        <span className="grid size-52 shrink-0 place-items-center">
          <AccountMenu
            account={account}
            items={
              onFeedback ? withFeedback(accountItems, onFeedback) : accountItems
            }
            look="avatar"
          />
        </span>
      )}
    </nav>
  );
}
