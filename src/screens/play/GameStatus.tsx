/** What is happening now: the panel's title, or the phone's header. */
export function GameStatus({
  text,
  thinking,
  size,
}: {
  text: string;
  thinking: boolean;
  size: "panel" | "phone";
}) {
  return (
    <h1
      className={
        size === "panel"
          ? "flex items-center gap-12 type-h2 text-primary"
          : "flex items-center gap-8 type-h4 text-primary"
      }
    >
      <span key={text} className="appear">
        {text}
      </span>
      {thinking && (
        <span aria-hidden className="flex gap-4 appear">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="size-8 rounded-round bg-inverse shimmer"
              style={{ animationDelay: `calc(var(--motion-panel) * ${dot})` }}
            />
          ))}
        </span>
      )}
    </h1>
  );
}
