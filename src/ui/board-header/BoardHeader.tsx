import type { ReactNode } from "react";
import { IconButton } from "../icon-button/IconButton";

export interface BoardHeaderProps {
  title: string;
  subtitle?: string;
  /** For phones, where the full one doesn't fit. */
  shortSubtitle?: string;
  /** Where the arrow goes: "Back to Review games". */
  backLabel: string;
  onBack: () => void;
  /** One or two icon buttons. */
  actions?: ReactNode;
}

/** The title above a board. Smaller than a page's, so the board gets the room. */
export function BoardHeader({
  title,
  subtitle,
  shortSubtitle = subtitle,
  backLabel,
  onBack,
  actions,
}: BoardHeaderProps) {
  return (
    <header className="flex h-44 items-center gap-12">
      <IconButton
        icon="arrow-left"
        variant="secondary"
        label={backLabel}
        onClick={onBack}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h1 className="truncate type-title-l text-primary">{title}</h1>
        {subtitle && (
          <p className="truncate type-caption text-secondary">
            <span className="tablet:hidden">{shortSubtitle}</span>
            <span className="hidden tablet:inline">{subtitle}</span>
          </p>
        )}
      </div>
      {actions}
    </header>
  );
}
