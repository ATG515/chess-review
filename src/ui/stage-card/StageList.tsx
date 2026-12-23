import Link from "next/link";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { nameBlunders, type Stage } from "./StageCard";

export interface StageListProps {
  stages: Stage[];
}

/** The other stages on a phone: one line each, which opens the stage. */
export function StageList({ stages }: StageListProps) {
  return (
    <ul className="rounded-2xl bg-surface px-20 py-4 text-primary shadow-elevation-1">
      {stages.map(({ id, title, blunders, href }, index) => (
        <li key={id} className={cx(index > 0 && "border-t border-subtle")}>
          <Link
            href={href}
            className="flex h-64 items-center gap-8 rounded-md focus-ring"
          >
            <span className="flex-1 type-title-l">{title}</span>
            <span className="type-numeral-xs">{blunders}</span>
            <span className="type-body-s text-secondary">
              {nameBlunders(blunders)}
            </span>
            <Icon name="chevron-right" size={16} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
