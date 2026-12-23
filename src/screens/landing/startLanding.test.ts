import { afterEach, expect, it, vi } from "vitest";
import { routes } from "@/config/routes";
import { KNOWN_PLAYER } from "../knownPlayer";
import { startLanding, staysHere } from "./startLanding";

/** Runs the script the way a browser would, and says what it did. */
const run = (search: string, saved: Record<string, string> = {}) => {
  const replace = vi.fn();
  const page = { style: { visibility: "" }, dataset: {} as { js?: string } };
  vi.stubGlobal("document", { documentElement: page });
  vi.stubGlobal("location", { search, replace });
  vi.stubGlobal("localStorage", { getItem: (key: string) => saved[key] });
  vi.stubGlobal("setTimeout", vi.fn());
  new Function(startLanding)();
  return { replace, page };
};

afterEach(() => vi.unstubAllGlobals());

it("shows the page to new visitors", () => {
  const { replace, page } = run("");
  expect(replace).not.toHaveBeenCalled();
  expect(page.dataset.js).toBe("");
});

it("sends players on to Home before anything is drawn", () => {
  const { replace, page } = run("", { [KNOWN_PLAYER]: "1" });
  expect(replace).toHaveBeenCalledWith(routes.home);
  expect(page.style.visibility).toBe("hidden");
});

it.each(["?welcome", "?code=abc", "?error=access_denied"])(
  "stays for everyone with %s in the address",
  (search) => {
    expect(run(search, { [KNOWN_PLAYER]: "1" }).replace).not.toHaveBeenCalled();
    expect(staysHere(search)).toBe(true);
  }
);
