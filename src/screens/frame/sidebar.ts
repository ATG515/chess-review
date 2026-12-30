import { useSyncExternalStore } from "react";
import { DEFAULT_SIDEBAR, SIDEBAR, type SidebarState } from "@/ui";

const KEY = "sidebar";

/**
 * Runs in the page's head, before anything is drawn, so the sidebar never
 * opens at one width and jumps to another.
 */
export const startSidebar = `(function(){try{var s=JSON.parse(localStorage.getItem("${KEY}"));if(s){var o="open"in s?s.open:s.pages;document.documentElement.style.setProperty("--sidebar-width",(o?s.width:${SIDEBAR.closed})+"px")}}catch(_){}})()`;

/**
 * What was kept, or the usual sidebar when it makes no sense. `pages` is from
 * when screens with a board had a sidebar of their own.
 */
export function readSidebar(saved: string | null): SidebarState {
  try {
    const { width, pages, open = pages } = JSON.parse(saved ?? "");
    if (width >= SIDEBAR.min && width <= SIDEBAR.max) {
      return { width, open: !!open };
    }
  } catch {
    // Nothing kept yet, or not readable.
  }
  return DEFAULT_SIDEBAR;
}

let current: SidebarState | undefined;
const listeners = new Set<() => void>();

const getSidebar = () => {
  if (!current) {
    try {
      current = readSidebar(localStorage.getItem(KEY));
    } catch {
      current = DEFAULT_SIDEBAR;
    }
  }
  return current;
};

function saveSidebar(sidebar: SidebarState) {
  current = sidebar;
  try {
    localStorage.setItem(KEY, JSON.stringify(sidebar));
  } catch {
    // Without storage it holds until the page closes.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The sidebar as the player left it, in this browser. */
export function useSidebar() {
  const sidebar = useSyncExternalStore(
    subscribe,
    getSidebar,
    () => DEFAULT_SIDEBAR
  );
  return { sidebar, onSidebarChange: saveSidebar };
}
