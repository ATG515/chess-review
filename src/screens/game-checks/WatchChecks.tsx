import { useRouter } from "next/router";
import { useEffect, useRef } from "react";
import { routes } from "@/config/routes";
import { GAMES_NEEDED } from "@/lib/stats";
import { showToast } from "@/ui";
import { BATCH_GAMES } from "./batches";
import { useGameChecks } from "./index";
import { useStayAwake } from "./useStayAwake";

/**
 * Sits in _app, because the games are checked whatever screen is open. Says
 * when a big check is finished to someone who is doing something else.
 */
export function WatchChecks() {
  const { pathname, push } = useRouter();
  const { phase, toCheck, checked, queued = 0, batch } = useGameChecks();
  const isBig = useRef(false);

  const isChecking = phase === "checking";
  useStayAwake(isChecking);

  const isLong = isChecking && toCheck - checked >= GAMES_NEEDED;
  useEffect(() => {
    if (isLong) isBig.current = true;
  }, [isLong]);

  // Not when the app opens in the middle of a check that got this far before.
  const isFirstBatch =
    batch?.size === BATCH_GAMES && toCheck - queued < BATCH_GAMES;
  useEffect(() => {
    if (!isFirstBatch || pathname === routes.home) return;
    showToast({
      message: `Your first ${BATCH_GAMES} games are read`,
      tone: "success",
      action: { label: "See stats", onSelect: () => void push(routes.home) },
    });
    // Only once, not on every page after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirstBatch]);

  useEffect(() => {
    if (phase === "idle") isBig.current = false;
    if (phase !== "done" || !isBig.current) return;
    isBig.current = false;
    if (pathname === routes.home) return;
    showToast({
      message:
        toCheck > BATCH_GAMES
          ? "All your games are read"
          : "Your patterns are ready",
      tone: "success",
      action: { label: "See them", onSelect: () => void push(routes.home) },
    });
  }, [phase, toCheck, pathname, push]);
  return null;
}
