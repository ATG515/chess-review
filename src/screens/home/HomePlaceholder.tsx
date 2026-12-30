import { useEffect, useState } from "react";
import { Skeleton } from "@/ui";

/** Reading saved games is nearly always quicker than this. */
const PATIENCE_MS = 300;
/** Longer means that games are being measured, which is only done once. */
const EXPLAIN_MS = 3000;

export function HomePlaceholder() {
  const [isSlow, setSlow] = useState(false);
  const [isVerySlow, setVerySlow] = useState(false);
  useEffect(() => {
    const slow = setTimeout(() => setSlow(true), PATIENCE_MS);
    const verySlow = setTimeout(() => setVerySlow(true), EXPLAIN_MS);
    return () => {
      clearTimeout(slow);
      clearTimeout(verySlow);
    };
  }, []);

  return (
    <div aria-busy aria-label="Loading Home" role="region">
      {isSlow && (
        <div className="flex flex-col gap-16 desktop:gap-32">
          <div className="h-48 max-w-dialog">
            <Skeleton on="page" />
          </div>
          <div className="grid gap-16 desktop:grid-cols-3">
            <div className="h-128 desktop:col-span-2">
              <Skeleton shape="block" on="page" />
            </div>
            <div className="h-128">
              <Skeleton shape="block" on="page" />
            </div>
          </div>
          {isVerySlow && (
            <p className="type-body-m text-secondary">
              Working out your statistics. This can take a minute or more, and
              they are kept for next time.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
