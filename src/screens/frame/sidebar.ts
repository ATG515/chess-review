import { useSyncExternalStore } from "react";
import { DEFAULT_SIDEBAR, SIDEBAR, type SidebarState } from "@/ui";

const KEY = "sidebar";

/**
 * Runs in the page's head, before anything is drawn, so the sidebar never
 * opens at one width and jumps to another.
 */
export const startSidebar = `(function(){try{var s=JSON.parse(localStorage.getItem("${KEY}"));if(s)["pages","boards"].forEach(function(p){document.documentElement.style.setProperty("--sidebar-"+p,(s[p]?s.width:${SIDEBAR.closed})+"px")})}catch(_){}})()`;

/** What was kept, or the usual sidebar when it makes no sense. */
export function readSidebar(saved: string | null): SidebarState {
  try {
    const { width, pages, boards } = JSON.parse(saved ?? "");
    if (width >= SIDEBAR.min && width <= SIDEBAR.max) {
      return { width, pages: !!pages, boards: !!boards };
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
