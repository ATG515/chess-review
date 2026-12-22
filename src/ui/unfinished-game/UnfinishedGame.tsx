import { Button } from "../button/Button";

export interface UnfinishedGameProps {
  /** Who and where: "Computer 1040, move 12". */
  detail: string;
  onResume: () => void;
}

export function UnfinishedGame({ detail, onResume }: UnfinishedGameProps) {
  return (
    <section
      aria-label="Unfinished game"
      className="flex items-center gap-12 rounded-lg bg-ink py-12 pr-12 pl-16"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="type-title-m text-on-ink">Unfinished game</h2>
        <p className="type-caption text-on-ink-muted">{detail}</p>
      </div>
      <Button variant="primary" label="Resume" onClick={onResume} />
    </section>
  );
}
