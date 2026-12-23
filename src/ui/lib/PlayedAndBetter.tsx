export interface PlayedAndBetterProps {
  /** In standard notation. */
  played: string;
  better?: string;
}

export function PlayedAndBetter({ played, better }: PlayedAndBetterProps) {
  return (
    <dl className="flex flex-col gap-4 type-body-s">
      <div className="flex gap-6">
        <dt className="text-secondary">You played</dt>
        <dd className="type-mono-notation-s">{played}</dd>
      </div>
      {better && (
        <div className="flex gap-6">
          <dt className="text-secondary">Better was</dt>
          <dd className="type-mono-notation-s">{better}</dd>
        </div>
      )}
    </dl>
  );
}
