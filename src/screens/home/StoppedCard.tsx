import { Button } from "@/ui";
import { useRetryWait } from "../retryWait";

export interface StoppedCardProps {
  title: string;
  body: string;
  /** When the chess site may be asked again. Until then the button waits. */
  retryAt?: number;
  onRetry: () => void;
}

/** In place of the patterns when the games couldn't be loaded or checked. */
export function StoppedCard({
  title,
  body,
  retryAt,
  onRetry,
}: StoppedCardProps) {
  const wait = useRetryWait(retryAt);
  return (
    <section className="flex h-full flex-col items-start justify-between gap-20 rounded-2xl bg-ink p-20 text-on-ink desktop:p-32">
      <div role="status" className="flex flex-col gap-12">
        <h2 className="type-h2">{title}</h2>
        <p className="type-body-m text-on-ink-muted">
          {wait ? `You can try again ${wait}.` : body}
        </p>
      </div>
      <Button
        label="Try again"
        variant="primary"
        leadingIcon="refresh"
        disabled={wait !== undefined}
        onClick={onRetry}
      />
    </section>
  );
}
