import { useEffect, useRef, useState } from "react";
import { Icon } from "../icon/Icon";
import { Kbd } from "../kbd/Kbd";
import { cx } from "../lib/cx";

export interface SearchFieldProps {
  /** What can be searched. Also the placeholder: "Search opponent or opening". */
  label: string;
  value: string;
  /** Called 150 ms after typing stops, and at once when cleared. */
  onChange: (value: string) => void;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export function SearchField({ label, value, onChange }: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);

  // Follows the page when it changes the search itself, such as Clear filters.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  useEffect(() => {
    const focusOnSlash = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", focusOnSlash);
    return () => {
      window.removeEventListener("keydown", focusOnSlash);
      clearTimeout(timer.current);
    };
  }, []);

  const type = (next: string) => {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(next), next ? 150 : 0);
  };

  return (
    <div
      role="search"
      className={cx(
        "flex h-control-md w-full items-center gap-8 rounded-md border pr-8 pl-16 text-secondary focus-ring-within transition-colors motion-fast focus-within:bg-surface",
        text ? "border-default bg-surface" : "border-transparent bg-inset"
      )}
    >
      <Icon name="search" size={18} />
      <input
        ref={input}
        type="text"
        inputMode="search"
        aria-label={label}
        aria-keyshortcuts="/"
        placeholder={label}
        value={text}
        onChange={(event) => type(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") type("");
        }}
        autoComplete="off"
        spellCheck={false}
        className="w-full min-w-0 flex-1 bg-transparent type-input text-primary outline-none placeholder:text-tertiary"
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            type("");
            input.current?.focus();
          }}
          className="relative hit-area grid size-24 cursor-pointer place-items-center rounded-sm text-secondary focus-ring wash"
        >
          <Icon name="close" size={16} />
        </button>
      ) : (
        <span className="hidden tablet:block">
          <Kbd label="/" />
        </span>
      )}
    </div>
  );
}
