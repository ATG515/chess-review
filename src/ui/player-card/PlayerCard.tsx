import { Avatar } from "../avatar/Avatar";

export interface PlayerCardProps {
  /** Exactly as the chess site writes it. */
  username: string;
  /** "Chess.com" or "Lichess". */
  site: string;
  /** At most three, in the order to show them. */
  ratings?: { label: string; rating: number }[];
  /** In place of the ratings, when there is something to say. */
  note?: string;
}

/** Shows someone the account we found, so that they can say it is theirs. */
export function PlayerCard({
  username,
  site,
  ratings = [],
  note,
}: PlayerCardProps) {
  return (
    <section
      aria-label={`${username} on ${site}`}
      className="flex w-full flex-col gap-20 rounded-2xl bg-surface p-24 shadow-elevation-1"
    >
      <div className="flex items-center gap-12">
        <Avatar name={username} size="xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="truncate type-h3 text-primary">{username}</p>
          <p className="type-body-s text-secondary">{site}</p>
        </div>
      </div>
      {(note || ratings.length > 0) && <hr className="border-subtle" />}
      {note ? (
        <p className="type-body-m text-secondary">{note}</p>
      ) : (
        ratings.length > 0 && (
          <dl className="grid grid-cols-3">
            {ratings.map(({ label, rating }) => (
              <div key={label} className="flex flex-col gap-6">
                <dt className="type-body-s text-secondary">{label}</dt>
                <dd className="type-numeral-xs text-primary">{rating}</dd>
              </div>
            ))}
          </dl>
        )
      )}
    </section>
  );
}
