import { useRouter } from "next/router";
import { useEffect, useRef } from "react";
import { routes } from "@/config/routes";
import { GAMES_NEEDED } from "@/lib/stats";
import { showToast } from "@/ui";
import { useGameChecks } from "./index";
import { useStayAwake } from "./useStayAwake";

/**
 * Sits in _app, because the games are checked whatever screen is open. Says
 * when a big check is finished to someone who is doing something else.
 */
export function WatchChecks() {
  const { pathname, push } = useRouter();
  const { phase, toCheck, checked } = useGameChecks();
  const isBig = useRef(false);

  const isChecking = phase === "checking";
  useStayAwake(isChecking);

  const isLong = isChecking && toCheck - checked >= GAMES_NEEDED;
  useEffect(() => {
    if (isLong) isBig.current = true;
  }, [isLong]);
  useEffect(() => {
    if (phase === "idle") isBig.current = false;
    if (phase !== "done" || !isBig.current) return;
    isBig.current = false;
    if (pathname === routes.home) return;
    showToast({
      message: "Your patterns are ready",
      tone: "success",
      action: { label: "See them", onSelect: () => void push(routes.home) },
    });
  }, [phase, pathname, push]);
  return null;
}
