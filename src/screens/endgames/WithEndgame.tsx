import type { ReactNode } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import type { EndgamePosition, EndgameType } from "@/lib/endgames";
import type { EndgameProgress } from "@/lib/progress";
import { EmptyState, Skeleton } from "@/ui";
import { findType, useEndgame, useEndgameProgress } from "./useEndgames";

export interface EndgamePageProps {
  position: EndgamePosition;
  type: EndgameType;
  known: EndgameProgress[];
}

/** Reads which endgame the address is about, and waits for it. */
export function WithEndgame({
  children,
}: {
  children: (props: EndgamePageProps) => ReactNode;
}) {
  const { isReady, query } = useRouter();
  const type = findType(query.position);
  const position = useEndgame(
    typeof query.position === "string" ? query.position : undefined
  );
  const known = useEndgameProgress();

  if (isReady && (!type || position === "failed")) {
    const action = {
      label: "Go to Practice Endgames",
      href: routes.endgames,
    };
    return (
      <div className="grid min-h-dvh place-items-center">
        {type ? (
          <EmptyState
            icon="refresh"
            title="This endgame"
            accent="didn’t load."
            body="Check your connection, then open it again."
            action={action}
          />
        ) : (
          <EmptyState
            icon="crown"
            title="This endgame"
            accent="isn’t here."
            body="Pick another one from the list."
            action={action}
          />
        )}
      </div>
    );
  }
  if (!type || !position || position === "failed" || !known) {
    return (
      <div
        aria-busy="true"
        aria-label="Opening the endgame"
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
  return children({ position, type, known });
}
