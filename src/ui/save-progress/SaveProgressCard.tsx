import { Button } from "../button/Button";
import { Icon } from "../icon/Icon";

export interface SaveProgressCardProps {
  /** Change it only when the sign-in ran out: "Log in again to keep saving". */
  title?: string;
  /** True from the press until the page leaves for Google. */
  loading?: boolean;
  onContinue: () => void;
  onClose: () => void;
}

/** The quiet reminder: at the foot of the sidebar, or among the cards on a phone. */
export function SaveProgressCard({
  title = "Save your progress",
  loading,
  onContinue,
  onClose,
}: SaveProgressCardProps) {
  return (
    <section
      aria-label={title}
      className="flex w-full flex-col gap-12 rounded-2xl bg-surface p-16 shadow-elevation-1"
    >
      <div className="flex items-start gap-8">
        <p className="flex-1 type-title-m text-primary">{title}</p>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="relative hit-area grid size-20 cursor-pointer place-items-center rounded-sm text-secondary focus-ring wash"
        >
          <Icon name="close" size={16} />
        </button>
      </div>
      <Button
        label="Continue with Google"
        fullWidth
        loading={loading}
        onClick={onContinue}
      />
    </section>
  );
}
