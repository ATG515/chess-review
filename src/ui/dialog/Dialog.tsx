import { Dialog as Base } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { Button } from "../button/Button";
import { Icon } from "../icon/Icon";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** The question: "Resign this game?" */
  title: string;
  /** What happens if they go ahead. */
  body?: string;
  /** Anything between the text and the buttons, such as a field. */
  children?: ReactNode;
  /** Say the action, never "Yes": "Resign". */
  confirm?: {
    label: string;
    onSelect: () => void;
    loading?: boolean;
    /** Until the player has picked something. */
    disabled?: boolean;
  };
  /** The safe way out. */
  cancelLabel?: string;
  /** Destructive uses the red button and ignores a press outside. */
  type?: "default" | "destructive";
}

export function Dialog({
  open,
  onClose,
  title,
  body,
  children,
  confirm,
  cancelLabel = "Cancel",
  type = "default",
}: DialogProps) {
  const destructive = type === "destructive";
  return (
    <Base.Root
      open={open}
      onOpenChange={(next) => !next && onClose()}
      disablePointerDismissal={destructive}
    >
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-10 bg-overlay fade" />
        <Base.Viewport className="fixed inset-0 z-10 grid items-end justify-items-center overflow-y-auto p-12 tablet:items-center tablet:p-16">
          <Base.Popup className="flex w-full max-w-dialog flex-col gap-16 rounded-2xl bg-surface p-24 shadow-elevation-3 outline-none rise">
            <div className="flex items-center gap-12">
              <Base.Title className="flex-1 type-h3 text-primary">
                {title}
              </Base.Title>
              <Base.Close
                aria-label="Close"
                className="relative hit-area grid size-24 cursor-pointer place-items-center rounded-sm text-secondary focus-ring wash"
              >
                <Icon name="close" size={20} />
              </Base.Close>
            </div>
            {body && (
              <Base.Description className="type-body-m text-secondary">
                {body}
              </Base.Description>
            )}
            {children}
            {confirm && (
              <div className="flex justify-end gap-8 pt-8">
                <Button variant="ghost" label={cancelLabel} onClick={onClose} />
                <Button
                  variant={destructive ? "danger" : "primary"}
                  label={confirm.label}
                  loading={confirm.loading}
                  disabled={confirm.disabled}
                  onClick={confirm.onSelect}
                />
              </div>
            )}
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}
