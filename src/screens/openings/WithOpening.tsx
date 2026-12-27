import type { ReactNode } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { OpeningProgress } from "@/lib/progress";
import { EmptyState, Skeleton } from "@/ui";
import { findOpeningHead, type OpeningHead } from "./course";
import {
  type OpeningData,
  useOpeningData,
  useOpeningProgress,
} from "./useOpenings";

export interface OpeningPageProps extends OpeningData {
  opening: OpeningHead;
  /** Undefined for an opening that wasn't started. */
  progress: OpeningProgress | undefined;
}

/** Reads which opening the address is about, and waits for everything on it. */
export function WithOpening({
  children,
}: {
  children: (props: OpeningPageProps) => ReactNode;
}) {
  const { isReady, query } = useRouter();
  const opening = findOpeningHead(query.opening);
  const data = useOpeningData(opening?.id);
  const known = useOpeningProgress();

  if (isReady && (!opening || data === "missing" || data === "failed")) {
    return (
      <div className="grid min-h-dvh place-items-center">
        {data === "failed" ? (
          <EmptyState
            icon="refresh"
            title="This opening"
            accent="didn’t load."
            body="Check your connection, then open it again."
            action={{
              label: "Go to Learn Openings",
              href: routes.openings,
            }}
          />
        ) : (
          <EmptyState
            icon="book"
            title="This opening"
            accent="isn’t here."
            body="Pick another one from the list."
            action={{
              label: "Go to Learn Openings",
              href: routes.openings,
            }}
          />
        )}
      </div>
    );
  }
  if (!opening || !data || typeof data === "string" || !known) {
    return <OpeningLoading />;
  }
  return children({
    ...data,
    opening,
    progress: known.find((one) => one.opening === opening.id),
  });
}

function OpeningLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Opening the lesson"
      className="flex flex-col gap-16 pt-64 desktop:flex-row desktop:gap-32"
    >
      <div className="aspect-square w-full desktop:max-w-board">
        <Skeleton shape="block" on="page" />
      </div>
      <div className="h-128 flex-1">
        <Skeleton shape="block" on="page" />
      </div>
    </div>
  );
}
