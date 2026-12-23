import { Avatar } from "../avatar/Avatar";
import { Icon } from "../icon/Icon";
import { Menu, type MenuEntry } from "../menu/Menu";

export interface Account {
  /** Exactly as the chess site writes it. */
  username: string;
  /** "Chess.com" or "Lichess", or both. */
  site: string;
  /** Instead of the initials, such as "2" for two accounts together. */
  avatar?: string;
}

export interface AccountMenuProps {
  account: Account;
  items: MenuEntry[];
  /** "row" at the foot of the sidebar, "avatar" in the tab bar. */
  look: "row" | "avatar";
}

export function AccountMenu({ account, items, look }: AccountMenuProps) {
  return (
    <Menu
      side="top"
      align={look === "row" ? "start" : "end"}
      items={items}
      trigger={
        look === "row" ? (
          <button
            type="button"
            className="flex w-full cursor-pointer items-center gap-12 overflow-hidden rounded-md p-8 text-left text-primary focus-ring wash"
          >
            <span className="sr-only">Account,</span>
            <Avatar name={account.avatar ?? account.username} />
            <span className="flex min-w-0 flex-1 flex-col gap-2 sidebar-word">
              <span className="truncate type-label-s text-primary">
                {account.username}
              </span>
              <span className="truncate type-caption text-tertiary">
                {account.site}
              </span>
            </span>
            <span className="shrink-0 sidebar-word">
              <Icon name="chevron-down" size={16} />
            </span>
          </button>
        ) : (
          <button
            type="button"
            className="relative hit-area grid cursor-pointer place-items-center rounded-round focus-ring"
          >
            <span className="sr-only">Account, {account.username}</span>
            <Avatar name={account.avatar ?? account.username} />
          </button>
        )
      }
    />
  );
}
