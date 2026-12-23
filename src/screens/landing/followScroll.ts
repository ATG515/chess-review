const followers = new Set<() => void>();

/** Calls `follower` on every scroll. Returns a function that stops it. */
export function followScroll(follower: () => void) {
  followers.add(follower);
  window.addEventListener("scroll", follower, { passive: true });
  return () => {
    followers.delete(follower);
    window.removeEventListener("scroll", follower);
  };
}

/** For the smooth scroll: the browser's own event comes one frame late. */
export const announceScroll = () => followers.forEach((follower) => follower());
