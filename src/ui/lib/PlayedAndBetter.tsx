export interface PlayedAndBetterProps {
  /** In standard notation. */
  played: string;
  better?: string;
}

/** The better move leads. What was played is the smaller line under it. */
export function PlayedAndBetter({ played, better }: PlayedAndBetterProps) {
  if (!better) {
    return (
      <dl>
        <Lead label="You played" move={played} />
      </dl>
    );
  }
  return (
    <dl className="flex flex-col gap-4">
      <Lead label="Better was" move={better} />
      <div className="flex gap-4 type-body-s text-secondary">
        <dt>You played</dt>
        <dd>{played}</dd>
      </div>
    </dl>
  );
}

function Lead({ label, move }: { label: string; move: string }) {
  return (
    <div>
      <dt className="type-body-s text-secondary">{label}</dt>
      <dd className="type-h3 text-primary">{move}</dd>
    </div>
  );
}
