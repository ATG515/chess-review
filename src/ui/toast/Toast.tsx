import { Toast as Base } from "@base-ui/react/toast";
import type { ReactNode } from "react";
import { Icon, type IconName } from "../icon/Icon";

export interface ToastOptions {
  /** Past tense, one line: "PGN copied". */
  message: string;
  tone?: "default" | "success" | "error";
  /** One thing they can do about it, such as Undo. */
  action?: { label: string; onSelect: () => void };
}

const ICON: Record<NonNullable<ToastOptions["tone"]>, IconName> = {
  default: "info",
  success: "check-circle",
  error: "alert",
};

const manager = Base.createToastManager();

/** Call from anywhere. Stays 4 seconds, or 6 with an action. */
export function showToast({
  message,
  tone = "default",
  action,
}: ToastOptions): void {
  manager.add({
    title: message,
    type: tone,
    timeout: action ? 6000 : 4000,
    actionProps: action && {
      children: action.label,
      onClick: action.onSelect,
    },
  });
}

/** Put once around the app. It shows at most two at a time. */
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Base.Provider toastManager={manager} limit={2}>
      {children}
      <Base.Portal>
        <Base.Viewport className="toast-viewport">
          <Toasts />
        </Base.Viewport>
      </Base.Portal>
    </Base.Provider>
  );
}

function Toasts() {
  const { toasts } = Base.useToastManager();
  return toasts.map((toast) => (
    <Base.Root
      key={toast.id}
      toast={toast}
      swipeDirection={["down", "right"]}
      className="toast rounded-md bg-ink text-on-ink shadow-elevation-3 focus-ring"
    >
      <Base.Content className="flex min-h-44 items-center gap-12 py-8 pr-8 pl-16">
        <Icon
          name={ICON[(toast.type ?? "default") as keyof typeof ICON]}
          size={18}
        />
        <Base.Title className="flex-1 type-label-m" />
        <Base.Action className="relative hit-area h-28 cursor-pointer rounded-md bg-border-on-ink px-12 type-label-s focus-ring wash-ink" />
        <Base.Close
          aria-label="Close"
          className="relative hit-area grid size-28 cursor-pointer place-items-center rounded-sm focus-ring wash-ink"
        >
          <Icon name="close" size={16} />
        </Base.Close>
      </Base.Content>
    </Base.Root>
  ));
}
