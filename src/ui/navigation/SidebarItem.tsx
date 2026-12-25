import Link from "next/link";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Tooltip } from "../tooltip/Tooltip";

export interface SidebarItemProps {
  label: string;
  icon: IconName;
  /** The page it leads to. */
  href?: string;
  /** Instead of `href`, for something that opens on the page. */
  onSelect?: () => void;
  active?: boolean;
  /** Only the icon is in view, so the label shows in a tooltip. */
  collapsed?: boolean;
}

export function SidebarItem({
  label,
  icon,
  href,
  onSelect,
  active = false,
  collapsed = false,
}: SidebarItemProps) {
  const className = cx(
    "sidebar-item flex h-control-md items-center gap-12 overflow-hidden rounded-md type-label-m focus-ring transition-colors motion-fast",
    active ? "bg-ink text-on-ink" : "text-primary wash"
  );
  const content = (
    <>
      <span className={cx("shrink-0", active && "text-signal")}>
        <Icon name={icon} />
      </span>
      <span className="sidebar-word">{label}</span>
    </>
  );
  return (
    <Tooltip label={label} side="right" disabled={!collapsed}>
      {href ? (
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={className}
        >
          {content}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className={cx(className, "w-full cursor-pointer")}
        >
          {content}
        </button>
      )}
    </Tooltip>
  );
}
