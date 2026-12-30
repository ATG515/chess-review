/** How the player left the sidebar. It is the same on every screen. */
export interface SidebarState {
  /** Its width when open, in pixels. */
  width: number;
  /** Closed, only its icons are in view. */
  open: boolean;
}

/** The narrowest width that fits every name, and the widest that is of use. */
export const SIDEBAR = { closed: 72, min: 200, max: 320 };

export const DEFAULT_SIDEBAR: SidebarState = {
  width: 240,
  open: true,
};

/** Closer to closed than to the narrowest open width, it snaps shut. */
const SNAP = (SIDEBAR.closed + SIDEBAR.min) / 2;

/** Where the sidebar goes when its edge is pulled to here. */
export const snapWidth = (width: number): number =>
  width < SNAP
    ? SIDEBAR.closed
    : Math.round(Math.min(Math.max(width, SIDEBAR.min), SIDEBAR.max));

/** The one value on the page that the layout follows. No React while dragging. */
export function setSidebarWidth(width: number) {
  document.documentElement.style.setProperty("--sidebar-width", `${width}px`);
}
