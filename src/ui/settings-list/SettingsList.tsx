import type { ReactNode } from "react";
import { Avatar } from "../avatar/Avatar";
import { Icon, type IconName } from "../icon/Icon";

export interface SettingsSectionProps {
  /** One or two words: "Chess accounts". */
  title: string;
  /** SettingsRow, one or more. */
  children: ReactNode;
}

export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <section className="flex flex-col gap-12">
      <h2 className="type-title-l text-primary">{title}</h2>
      <ul className="rounded-2xl bg-surface px-20 py-4 shadow-elevation-1">
        {children}
      </ul>
    </section>
  );
}

export interface SettingsRowProps {
  /** What stands in front: a player, an icon or a single letter. */
  lead: { player: string } | { icon: IconName } | { letter: string };
  title: string;
  detail?: string;
  /** One small button. */
  action: ReactNode;
}

export function SettingsRow({ lead, title, detail, action }: SettingsRowProps) {
  return (
    <li className="flex items-center gap-12 border-t border-subtle py-12 first:border-t-0">
      {"player" in lead ? (
        <Avatar name={lead.player} size="lg" />
      ) : (
        <span
          aria-hidden
          className="grid size-40 shrink-0 place-items-center rounded-lg bg-inset type-label-m text-primary"
        >
          {"icon" in lead ? <Icon name={lead.icon} /> : lead.letter}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="truncate type-title-m text-primary">{title}</span>
        {detail && (
          <span className="wrap-anywhere type-body-s text-secondary">
            {detail}
          </span>
        )}
      </span>
      {action}
    </li>
  );
}
