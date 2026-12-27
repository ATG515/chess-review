import { useEffect, useState } from "react";
import { ScreenTitle, Skeleton } from "@/ui";

/** Reading saved games is nearly always quicker than this. */
const PATIENCE_MS = 300;

export function MyGamesPlaceholder() {
  const [isSlow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="region"
      aria-busy
      aria-label="Loading your games"
      className="flex flex-col gap-16 desktop:gap-24"
    >
      <ScreenTitle first="Pick a game" second="to learn from" />
      {isSlow && (
        <div className="flex flex-col gap-12">
          <div className="h-44 max-w-dialog">
            <Skeleton shape="block" on="page" />
          </div>
          <div className="flex flex-col gap-20 rounded-2xl bg-surface p-20">
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="flex items-center gap-20">
                <span className="size-control-xl">
                  <Skeleton />
                </span>
                <span className="h-20 flex-1">
                  <Skeleton />
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
