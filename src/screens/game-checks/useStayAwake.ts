import { useEffect } from "react";

/**
 * Keeps the screen on, because a phone that locks itself stops the checks. The
 * browser ends it whenever the page is out of sight, so it asks again after.
 */
export const useStayAwake = (isNeeded: boolean) => {
  useEffect(() => {
    if (!isNeeded || !("wakeLock" in navigator)) return;
    let isOver = false;
    let lock: WakeLockSentinel | undefined;

    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const given = await navigator.wakeLock.request("screen");
        if (isOver) void given.release();
        else lock = given;
      } catch {
        // Refused, for example when the battery is low. The page still works.
      }
    };
    const onVisible = () => void ask();
    void ask();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      isOver = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [isNeeded]);
};
