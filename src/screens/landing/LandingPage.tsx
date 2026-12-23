import { useRouter } from "next/router";
import { useEffect, useLayoutEffect } from "react";
import { routes } from "@/config/routes";
import { useCurrentAccount } from "../game-checks";
import { LandingScreen } from "./LandingScreen";
import { staysHere } from "./startLanding";
import { useSmoothScroll } from "./useSmoothScroll";

declare global {
  interface Window {
    /** Set once the page's own code runs. See startLanding. */
    __landing?: boolean;
  }
}

// React skips layout effects on the server, and says so.
const useEarlyEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The landing page for new visitors. Sends players on to their Home. */
export function LandingPage() {
  const { replace } = useRouter();
  const { account } = useCurrentAccount();
  useSmoothScroll();

  useEarlyEffect(() => {
    window.__landing = true;
    document.documentElement.dataset.js = "";
  }, []);

  useEffect(() => {
    if (account && !staysHere(location.search)) void replace(routes.home);
  }, [account, replace]);

  return <LandingScreen />;
}
