import { useEffect, useState } from "react";
import { Skeleton } from "@/ui";

/** Reading saved games is nearly always quicker than this. */
const PATIENCE_MS = 300;

export function HomePlaceholder() {
  const [isSlow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div aria-busy aria-label="Loading Home" role="region">
      {isSlow && (
        <div className="flex flex-col gap-16 desktop:gap-32">
          <div className="h-48 max-w-dialog">
            <Skeleton />
          </div>
          <div className="grid gap-16 desktop:grid-cols-3">
            <div className="h-128 desktop:col-span-2">
              <Skeleton shape="block" />
            </div>
            <div className="h-128">
              <Skeleton shape="block" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
