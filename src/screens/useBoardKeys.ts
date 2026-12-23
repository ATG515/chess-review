import { useEffect, useRef } from "react";

/** Typing, things that are open on top of the page, and the sidebar's edge. */
const BUSY =
  "input, textarea, select, [role=menu], [role=dialog], [role=alertdialog], [role=separator]";

/**
 * Keys that belong to the board, wherever the last press was. They are caught
 * before tabs, lists and the graph can use them for themselves.
 */
export function useBoardKeys(keys: Record<string, () => void>) {
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });

  useEffect(() => {
    // Whoever came here with the Tab key walks the squares with the arrow keys.
    // After a click on a square, the arrow keys still step through the moves.
    let cameByKeyboard = false;
    const onPointerDown = () => {
      cameByKeyboard = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") cameByKeyboard = true;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const { key, target } = event;
      const action = latest.current[key.length === 1 ? key.toLowerCase() : key];
      if (!action) return;
      if (target instanceof Element) {
        if (target.closest(BUSY)) return;
        if (
          cameByKeyboard &&
          key.startsWith("Arrow") &&
          target.closest("[data-square]")
        ) {
          return;
        }
      }
      event.preventDefault();
      event.stopPropagation();
      action();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);
}
