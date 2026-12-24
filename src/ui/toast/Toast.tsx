import { Toast as Base } from "@base-ui/react/toast";
import type { ReactNode } from "react";
import { Spinner } from "../button/Spinner";
import { Icon, type IconName } from "../icon/Icon";

export interface ToastOptions {
  /** Past tense, one line: "PGN copied". */
  message: string;
  tone?: "default" | "success" | "error";
  /** One thing they can do about it, such as Undo. */
  action?: { label: string; onSelect: () => void };
}

interface ProgressToast {
  /** Says what came of it, also when the first message was closed. */
  finish: (result: ToastOptions) => void;
  close: () => void;
}

const ICON: Record<NonNullable<ToastOptions["tone"]>, IconName> = {
  default: "info",
  success: "check-circle",
  error: "alert",
};

const manager = Base.createToastManager();

/** Call from anywhere. Stays 4 seconds, 6 with an action, 8 when it is long. */
export function showToast(options: ToastOptions): void {
  manager.add(toToast(options));
}

/**
 * For something that takes a moment. Stays until you call the result, so say
 * what is happening: "Asking Chess.com for new games…".
 */
export function showProgress(message: string): ProgressToast {
  let isOpen = true;
  const id = manager.add({
    title: message,
    type: "busy",
    timeout: 0,
    onClose: () => (isOpen = false),
  });
  return {
    finish: (result) => {
      if (isOpen) manager.update(id, toToast(result));
      else showToast(result);
    },
    close: () => manager.close(id),
  };
}

const toToast = ({ message, tone = "default", action }: ToastOptions) => ({
  title: message,
  type: tone,
  timeout: getTimeout(message, action),
  actionProps: action && {
    children: action.label,
    onClick: action.onSelect,
  },
});

/** Two sentences take longer to read than "PGN copied". */
const getTimeout = (message: string, action: ToastOptions["action"]) =>
  message.length > 60 ? 8000 : action ? 6000 : 4000;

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
        {toast.type === "busy" ? (
          <Spinner />
        ) : (
          <Icon
            name={ICON[(toast.type ?? "default") as keyof typeof ICON]}
            size={18}
          />
        )}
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
