import { useCallback, useEffect, useState } from "react";
import { progress } from "@/lib/progress";
import { setMoveSounds } from "@/ui";

const SETTING = "moveSounds";

/** Whether moves make a sound. On until the player turns it off. */
export function useMoveSounds() {
  const [isOn, setIsOn] = useState(true);

  useEffect(() => {
    let left = false;
    progress
      .getSetting<boolean>(SETTING)
      .then((saved) => {
        if (left) return;
        setIsOn(saved ?? true);
        setMoveSounds(saved ?? true);
      })
      .catch(console.error);
    return () => {
      left = true;
    };
  }, []);

  const change = useCallback((on: boolean) => {
    setIsOn(on);
    setMoveSounds(on);
    void progress.saveSetting(SETTING, on).catch(console.error);
  }, []);

  return { isOn, change };
}
