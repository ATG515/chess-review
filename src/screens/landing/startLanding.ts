import { routes } from "@/config/routes";
import { KNOWN_PLAYER } from "../knownPlayer";

/** Add it to the address to see the landing page while using the app. */
export const STAY = "welcome";

/**
 * Whether this address should show the landing page to everyone: when asked
 * to, or when a login that went wrong ended up here.
 */
export const staysHere = (search: string) => {
  const query = new URLSearchParams(search);
  return [STAY, "code", "error"].some((name) => query.has(name));
};

/**
 * Runs in the page's head, before anything is drawn. Players who use the app
 * go on to Home, and `data-js` lets the page hide what will arrive with
 * movement. If the app's own code never starts, everything is shown.
 */
export const startLanding = `(function(){var e=document.documentElement;try{if(localStorage.getItem(${JSON.stringify(KNOWN_PLAYER)})&&!/[?&](${STAY}|code|error)\\b/.test(location.search)){e.style.visibility="hidden";location.replace(${JSON.stringify(routes.home)});return}}catch(_){}e.dataset.js="";setTimeout(function(){if(!window.__landing)delete e.dataset.js},6000)})()`;
