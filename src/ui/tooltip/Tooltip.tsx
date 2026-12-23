import { Tooltip as Base } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import { Kbd } from "../kbd/Kbd";

export interface TooltipProps {
  /** The name of the control, in one to four words. */
  label: string;
  shortcut?: string;
  side?: "top" | "right" | "bottom" | "left";
  /** While the name is already in view. */
  disabled?: boolean;
  /** The control it names. It must accept a ref. */
  children: ReactElement;
}

/** Put once around the app. Moving between controls then shows the next one at once. */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <Base.Provider delay={400} closeDelay={0}>
      {children}
    </Base.Provider>
  );
}

export function Tooltip({
  label,
  shortcut,
  side = "top",
  disabled = false,
  children,
}: TooltipProps) {
  return (
    <Base.Root disabled={disabled}>
      <Base.Trigger render={children} />
      <Base.Portal>
        <Base.Positioner side={side} sideOffset={8} className="z-20">
          <Base.Popup
            // The control already has this name, so it isn't read twice.
            aria-hidden
            className="flex items-center gap-8 rounded-sm bg-ink px-12 py-6 type-label-xs text-on-ink shadow-elevation-2 pop"
          >
            {label}
            {shortcut && <Kbd label={shortcut} tone="dark" />}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
