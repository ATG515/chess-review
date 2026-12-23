import { type ReactNode, useEffect, useRef, useState } from "react";

export interface RevealProps {
  as?: "div" | "section" | "header" | "article" | "li";
  /** At the top of the page there is nothing to wait for. */
  atOnce?: boolean;
  /** For the last thing on the page, which can't scroll any higher. */
  atEdge?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Part of the page whose contents arrive when it comes into view, once. What
 * moves inside says how: `sweep`, `settle`, `come-up` or `pop-in`.
 */
export function Reveal({
  as: Tag = "div",
  atOnce = false,
  atEdge = false,
  className,
  children,
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [isShown, setIsShown] = useState(atOnce);

  useEffect(() => {
    if (isShown || !ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Also when it is already above, after a reload further down.
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          setIsShown(true);
        }
      },
      { rootMargin: atEdge ? "0px" : "0px 0px -12% 0px" }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [isShown, atEdge]);

  return (
    <Tag
      ref={ref as never}
      data-reveal={isShown ? "shown" : "waiting"}
      className={className}
    >
      {children}
    </Tag>
  );
}
