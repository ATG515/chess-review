import { useEffect } from "react";

/**
 * Focus rings are for people who move around with the keyboard. Browsers also
 * show one on whatever was clicked last, as soon as any key is pressed. While
 * the mouse is in use, `data-pressing` on the page keeps the rings away. They
 * come back with the Tab key, or when another key moves the focus. Switching to
 * another window and back, with Cmd+Tab for one, is neither.
 */
export function useFocusRings() {
  useEffect(() => {
    const page = document.documentElement;
    let byKey = false;
    const onPointerDown = () => {
      byKey = false;
      page.dataset.pressing = "";
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      byKey = true;
      if (event.key === "Tab") delete page.dataset.pressing;
    };
    const onKeyUp = () => {
      byKey = false;
    };
    // The browser focuses the same thing again when the window comes back.
    const onBlur = (event: FocusEvent) => {
      if (event.target === window) byKey = false;
    };
    const onFocusIn = () => {
      if (byKey) delete page.dataset.pressing;
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
