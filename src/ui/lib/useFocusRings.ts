import { useEffect } from "react";

/**
 * Focus rings are for people who move around with the keyboard. Browsers also
 * show one on whatever was clicked last, as soon as any key is pressed. While
 * the mouse is in use, `data-pressing` on the page keeps the rings away. They
 * come back with the Tab key, or when another key moves the focus.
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
      byKey = true;
      if (event.key === "Tab") delete page.dataset.pressing;
    };
    const onKeyUp = () => {
      byKey = false;
    };
    const onFocusIn = () => {
      if (byKey) delete page.dataset.pressing;
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("focusin", onFocusIn, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("focusin", onFocusIn, true);
    };
  }, []);
}
