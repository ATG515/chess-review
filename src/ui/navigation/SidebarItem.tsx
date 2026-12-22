import Link from "next/link";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Tooltip } from "../tooltip/Tooltip";

export interface SidebarItemProps {
  label: string;
  icon: IconName;
  href: string;
  active?: boolean;
  /** Shows the icon only, with the label in a tooltip. */
  collapsed?: boolean;
}

export function SidebarItem({
  label,
  icon,
  href,
  active = false,
  collapsed = false,
}: SidebarItemProps) {
  const link = (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cx(
        "flex h-control-md items-center rounded-md type-label-m focus-ring transition-colors motion-fast",
        collapsed ? "justify-center" : "gap-12 pr-8 pl-12",
        active ? "bg-ink text-on-ink" : "text-primary wash"
      )}
    >
      <span className={active ? "text-signal" : undefined}>
        <Icon name={icon} />
      </span>
      {!collapsed && label}
    </Link>
  );
  return collapsed ? (
    <Tooltip label={label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}
