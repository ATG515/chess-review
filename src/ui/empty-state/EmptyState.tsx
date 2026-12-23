import { Button } from "../button/Button";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface EmptyStateProps {
  icon?: IconName;
  /** "No games" */
  title: string;
  /** The last word, in the italic accent: "yet." */
  accent?: string;
  /** What to do next, in one line. */
  body: string;
  action?: { label: string; onSelect?: () => void; href?: string };
  /** Inline sits inside a card or list. */
  size?: "page" | "inline";
}

export function EmptyState({
  icon = "book",
  title,
  accent,
  body,
  action,
  size = "page",
}: EmptyStateProps) {
  const page = size === "page";
  return (
    <div
      className={cx(
        "mx-auto flex w-full max-w-empty flex-col items-center rounded-2xl text-center",
        page ? "gap-16 p-32" : "gap-12 border border-dashed border-default p-24"
      )}
    >
      <span
        className={cx(
          "grid place-items-center rounded-round bg-inset text-primary",
          page ? "size-64" : "size-control-lg"
        )}
      >
        <Icon name={icon} size={page ? 24 : 20} />
      </span>
      <h2
        className={cx(
          "flex flex-wrap items-baseline justify-center gap-x-8 text-primary",
          page ? "type-h3" : "type-h4"
        )}
      >
        {title}
        {accent && (
          <span className={page ? "type-accent-quote" : "type-accent-xs"}>
            {accent}
          </span>
        )}
      </h2>
      <p className={cx("text-secondary", page ? "type-body-m" : "type-body-s")}>
        {body}
      </p>
      {action && (
        <Button
          variant="primary"
          size={page ? "medium" : "small"}
          label={action.label}
          href={action.href}
          onClick={action.onSelect}
        />
      )}
    </div>
  );
}
