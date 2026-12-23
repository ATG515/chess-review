import { Menu as Base } from "@base-ui/react/menu";
import type { ReactElement } from "react";
import { Icon, type IconName } from "../icon/Icon";
import { Kbd } from "../kbd/Kbd";

export interface MenuAction {
  /** Verb first. A danger item says what it deletes. */
  label: string;
  onSelect: () => void;
  icon?: IconName;
  shortcut?: string;
  selected?: boolean;
  tone?: "default" | "danger";
}

/** Actions, with "divider" between groups. Put danger items last. */
export type MenuEntry = MenuAction | "divider";

export interface MenuProps {
  /** The button that opens it. It must accept a ref. */
  trigger: ReactElement;
  /** Up to eight actions. A list to pick from, such as months, scrolls. */
  items: MenuEntry[];
  side?: "top" | "bottom";
  align?: "start" | "end";
}

export function Menu({
  trigger,
  items,
  side = "bottom",
  align = "start",
}: MenuProps) {
  return (
    <Base.Root>
      <Base.Trigger render={trigger} />
      <Base.Portal>
        <Base.Positioner
          side={side}
          align={align}
          sideOffset={4}
          className="z-20"
        >
          <Base.Popup className="flex max-h-(--available-height) min-w-menu flex-col gap-2 rounded-lg border border-subtle bg-raised overflow-y-auto p-6 shadow-elevation-2 outline-none scroll-quiet pop">
            {items.map((item, index) =>
              item === "divider" ? (
                <Base.Separator
                  key={`divider-${index}`}
                  className="h-1 shrink-0 bg-border-subtle"
                />
              ) : (
                <Base.Item
                  key={item.label}
                  onClick={item.onSelect}
                  data-danger={item.tone === "danger" || undefined}
                  className="flex h-36 shrink-0 cursor-pointer items-center gap-12 rounded-sm pr-8 pl-12 type-label-m text-primary outline-none select-none data-danger:text-status-danger data-highlighted:bg-hover"
                >
                  {item.icon && <Icon name={item.icon} size={18} />}
                  <span className="flex-1">{item.label}</span>
                  {item.selected && (
                    <>
                      <span className="sr-only">Selected</span>
                      <Icon name="check" size={16} />
                    </>
                  )}
                  {item.shortcut && <Kbd label={item.shortcut} />}
                </Base.Item>
              )
            )}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
