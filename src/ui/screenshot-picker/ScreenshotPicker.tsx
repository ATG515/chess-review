import { type DragEvent, useEffect, useEffectEvent, useRef } from "react";
import { Icon } from "../icon/Icon";

export interface Screenshot {
  id: string;
  /** Where the browser finds the picture, such as a "blob:" address. */
  src: string;
}

export interface ScreenshotPickerProps {
  label: string;
  screenshots: Screenshot[];
  /** With this many, there is no room for another. */
  max: number;
  /** Only pictures, and possibly more than there is room for. */
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  /** Why the last one wasn't added, and what to do. */
  error?: string;
  disabled?: boolean;
}

const TILE = "h-76 w-full overflow-hidden rounded-md border";

const picturesIn = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].filter(({ type }) => type.startsWith("image/"));

/** Choose pictures, drop them here, or paste one anywhere while it is open. */
export function ScreenshotPicker({
  label,
  screenshots,
  max,
  onAdd,
  onRemove,
  error,
  disabled = false,
}: ScreenshotPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const add = (files: File[]) => {
    if (files.length > 0 && !disabled) onAdd(files);
  };

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    const pictures = picturesIn(event.clipboardData);
    if (pictures.length === 0) return;
    event.preventDefault();
    add(pictures);
  });
  useEffect(() => {
    const listener = (event: ClipboardEvent) => onPaste(event);
    document.addEventListener("paste", listener);
    return () => document.removeEventListener("paste", listener);
  }, []);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    add(picturesIn(event.dataTransfer));
  };

  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col gap-8"
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <span aria-hidden className="type-label-s text-primary">
        {label}
      </span>
      <div className="grid grid-cols-3 gap-8">
        {screenshots.map(({ id, src }, i) => (
          <div key={id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- It is only in this browser. */}
            <img
              src={src}
              alt={`Screenshot ${i + 1}`}
              className={`${TILE} border-default object-cover object-top`}
            />
            <button
              type="button"
              aria-label={`Remove screenshot ${i + 1}`}
              disabled={disabled}
              onClick={() => onRemove(id)}
              className="absolute top-4 right-4 hit-area grid size-24 cursor-pointer place-items-center rounded-round bg-ink text-on-ink focus-ring wash-ink"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
        {screenshots.length < max && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => input.current?.click()}
            className={`${TILE} flex cursor-pointer flex-col items-center justify-center gap-4 border-dashed border-default text-secondary focus-ring wash`}
          >
            <Icon name="plus" />
            <span className="type-label-s">Add</span>
            <span className="sr-only">a screenshot</span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label={label}
        onChange={(event) => {
          add([...(event.target.files ?? [])]);
          // So that the same picture can be chosen again after removing it.
          event.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="type-caption text-status-danger">
          {error}
        </p>
      )}
    </div>
  );
}
