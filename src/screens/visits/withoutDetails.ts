/**
 * The address a visit is counted under. Everything after "?" is left out,
 * because it can hold a username or a login code, and so is which game it was.
 */
export function withoutDetails(address: string): string {
  const url = new URL(address);
  const path = url.pathname.replace(/^\/games\/.+/, "/games/[id]");
  return url.origin + path;
}
