import { type RefObject, useEffect, useRef, useState } from "react";
import { followScroll } from "./followScroll";
import { followPushes, nearestStop, wheelStop } from "./stops";
import { glideTo, guardWheel, scrollGoal } from "./useSmoothScroll";

/** How far past the stops a finger has left them, and is far from them. */
const LEFT = 24;
const FAR = 400;

/** How far the page is above the first stop or below the last. */
const pastStops = (stops: number[]) =>
  Math.max(stops[0] - window.scrollY, window.scrollY - stops[stops.length - 1]);

/**
 * Which step a stage shows while the page scrolls past its stops (elements
 * with `data-stop` inside `track`). One turn of the wheel moves one step. See
 * `stage` in styles.css. Where nothing is held, only `show` changes the step.
 */
export function useStage(track: RefObject<HTMLElement | null>) {
  const [step, setStep] = useState(0);
  const go = useRef<(step: number) => void>(setStep);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const marks = [...element.querySelectorAll<HTMLElement>("[data-stop]")];
    const isHeld = () => marks[0].offsetParent !== null;
    const stops = () =>
      marks.map((mark) => mark.getBoundingClientRect().top + window.scrollY);

    const page = document.documentElement;
    let isMoving = false;
    let isSpent = false;
    const isNewPush = followPushes();

    go.current = (next) => {
      setStep(next);
      if (!isHeld()) return;
      isMoving = true;
      delete page.dataset.touch;
      glideTo(stops()[next], () => {
        isMoving = false;
      });
    };

    const stopWheel = guardWheel((delta, at) => {
      const isNew = isNewPush(delta, at);
      if (isMoving) return true;
      if (isSpent && !isNew) return true;
      isSpent = false;
      if (!isHeld() || delta === 0) return false;
      const next = wheelStop(stops(), scrollGoal(), delta);
      if (next === undefined) return false;
      isSpent = true;
      go.current(next);
      return true;
    });

    // The stops catch a swipe. They would hold back a wheel, and a finger that
    // has just left them, so those go free.
    let wasInside = false;
    const follow = () => {
      if (isMoving || !isHeld()) return;
      const all = stops();
      setStep(nearestStop(all, window.scrollY));
      const outside = pastStops(all);
      if (wasInside && outside > LEFT) delete page.dataset.touch;
      if (outside <= 0) wasInside = true;
      if (outside > FAR) wasInside = false;
    };
    follow();
    const stopFollowing = followScroll(follow);

    const touch = () => {
      if (!wasInside || pastStops(stops()) <= LEFT) page.dataset.touch = "";
    };
    const wheel = () => delete page.dataset.touch;
    window.addEventListener("touchstart", touch, { passive: true });
    window.addEventListener("wheel", wheel, { passive: true, capture: true });

    return () => {
      stopWheel();
      stopFollowing();
      window.removeEventListener("touchstart", touch);
      window.removeEventListener("wheel", wheel, { capture: true });
      delete page.dataset.touch;
    };
  }, [track]);

  return { step, show: (next: number) => go.current(next) };
}
