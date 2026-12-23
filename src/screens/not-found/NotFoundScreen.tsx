import { routes } from "@/config/routes";
import { EmptyState } from "@/ui";

/** For an address that leads nowhere. */
export function NotFoundScreen() {
  return (
    <main className="grid min-h-dvh place-items-center app-surface px-20">
      <EmptyState
        icon="search"
        title="Nothing"
        accent="here."
        body="This page doesn’t exist, or it has moved."
        action={{ label: "Go to Chess Review", href: routes.landing }}
      />
    </main>
  );
}
