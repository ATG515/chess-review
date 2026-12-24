import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { useRouter } from "next/router";
import { withoutDetails } from "./withoutDetails";

const hideDetails = (event: BeforeSendEvent) => ({
  ...event,
  url: withoutDetails(event.url),
});

/**
 * Counts page views with Vercel Web Analytics, on the live site only. It sends
 * the page's pattern, such as /games/[id], and never the full address. The
 * privacy policy describes this, so change both together.
 */
export function CountVisits() {
  const { pathname } = useRouter();
  if (process.env.NODE_ENV !== "production") return null;
  return (
    <Analytics route={pathname} path={pathname} beforeSend={hideDetails} />
  );
}
