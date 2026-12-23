import Link from "next/link";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Tooltip } from "../tooltip/Tooltip";

export interface SidebarItemProps {
  label: string;
  icon: IconName;
  href: string;
  active?: boolean;
  /** Only the icon is in view, so the label shows in a tooltip. */
  collapsed?: boolean;
}

export function SidebarItem({
  label,
  icon,
  href,
  active = false,
  collapsed = false,
}: SidebarItemProps) {
  return (
    <Tooltip label={label} side="right" disabled={!collapsed}>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "sidebar-item flex h-control-md items-center gap-12 overflow-hidden rounded-md type-label-m focus-ring transition-colors motion-fast",
          active ? "bg-ink text-on-ink" : "text-primary wash"
        )}
      >
        <span className={cx("shrink-0", active && "text-signal")}>
          <Icon name={icon} />
        </span>
        <span className="sidebar-word">{label}</span>
      </Link>
    </Tooltip>
  );
}
