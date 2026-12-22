import Link from "next/link";
import { Button } from "../button/Button";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";

type Tone = "win" | "draw" | "loss" | "none";

export interface RecentGame {
  id: string;
  href: string;
  result: "win" | "draw" | "loss";
  opponent: string;
  rating?: number;
  /** "They resigned" */
  ending: string;
  /** "Blitz, yesterday" and "9:39 pm". Shown until the game is checked. */
  played: { day: string; time: string };
  /** How the player stood. Shown once every game in the list has it. */
  stages?: {
    afterMove10: { label: string; tone: Tone };
    intoEndgame: { label: string; tone: Tone };
  };
}

export interface RecentGamesProps {
  /** "Recent games" */
  title: string;
  /** Newest first. A phone shows the first three. */
  games: RecentGame[];
  allGamesHref: string;
}

/** From the design. On a phone these columns aren't there. */
const COLUMN = {
  stage: { width: "10.625rem" },
  endgame: { width: "11.875rem" },
  ending: { width: "13.75rem" },
  day: { width: "15rem" },
  time: { width: "5rem" },
};
const PHONE_GAMES = 3;

const MARK: Record<Tone, string> = {
  win: "bg-result-win",
  draw: "bg-result-draw",
  loss: "bg-result-loss",
  none: "bg-border-default",
};

export function RecentGames({ title, games, allGamesHref }: RecentGamesProps) {
  const withStages = games.every(({ stages }) => stages);
  return (
    <section className="flex flex-col gap-12 pt-8 desktop:gap-16 desktop:pt-0">
      <div className="flex h-32 items-center justify-between pl-4 desktop:pl-0">
        <h2 className="type-h4 text-primary desktop:type-h3">{title}</h2>
        <span className="hidden desktop:block">
          <Button label="See all games" size="small" href={allGamesHref} />
        </span>
        <span className="desktop:hidden">
          <Button
            label="See all"
            size="small"
            variant="ghost"
            href={allGamesHref}
          />
        </span>
      </div>
      <div className="rounded-2xl bg-surface px-16 py-4 text-primary shadow-elevation-1 desktop:px-24 desktop:py-8">
        {withStages && (
          // Each row says these itself, for people who listen to the page.
          <div
            aria-hidden
            className="hidden h-40 items-center gap-16 border-b border-subtle type-caption text-tertiary desktop:flex"
          >
            <span className="flex-1">Game</span>
            <span style={COLUMN.stage}>After move 10</span>
            <span style={COLUMN.endgame}>Going into the endgame</span>
            <span style={COLUMN.ending}>How it ended</span>
            <span className="w-16" />
          </div>
        )}
        <ul>
          {games.map((game, index) => (
            <li
              key={game.id}
              className={cx(
                index > 0 && "border-t border-subtle",
                index >= PHONE_GAMES && "hidden desktop:block"
              )}
            >
              <GameRow
                {...game}
                stages={withStages ? game.stages : undefined}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const RESULT = {
  win: {
    letter: "W",
    name: "Won",
    look: "bg-status-success-bg text-status-success",
  },
  draw: {
    letter: "½",
    name: "Drew",
    look: "bg-status-neutral-bg text-status-neutral",
  },
  loss: {
    letter: "L",
    name: "Lost",
    look: "bg-status-danger-bg text-status-danger",
  },
};

function GameRow({
  href,
  result,
  opponent,
  rating,
  ending,
  played,
  stages,
}: RecentGame) {
  const { letter, name, look } = RESULT[result];
  return (
    <Link
      href={href}
      className="group relative flex h-64 items-center gap-12 rounded-md focus-ring desktop:gap-16"
    >
      <span
        className={cx(
          "grid size-28 shrink-0 place-items-center rounded-sm type-label-s",
          look
        )}
      >
        <span aria-hidden>{letter}</span>
        <span className="sr-only">{name} against</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex items-center gap-8">
          <span className="truncate type-title-m">{opponent}</span>
          {rating !== undefined && (
            <span className="hidden type-mono-meta text-tertiary desktop:inline">
              {rating}
            </span>
          )}
        </span>
        <span className="type-caption text-secondary desktop:hidden">
          {ending}
        </span>
      </span>
      {stages ? (
        <>
          <Standing
            name="After move 10"
            {...stages.afterMove10}
            style={COLUMN.stage}
          />
          <Standing
            name="Going into the endgame"
            {...stages.intoEndgame}
            style={COLUMN.endgame}
          />
          <span
            className="hidden type-body-s text-secondary desktop:block"
            style={COLUMN.ending}
          >
            {ending}
          </span>
        </>
      ) : (
        <>
          <span
            className="hidden type-body-s text-secondary desktop:block"
            style={COLUMN.day}
          >
            {played.day}
          </span>
          <span className="hidden flex-1 type-body-s desktop:block">
            {ending}
          </span>
          <span
            className="hidden text-right type-body-s text-secondary desktop:block"
            style={COLUMN.time}
          >
            {played.time}
          </span>
        </>
      )}
      <span className="grid transition-transform motion-fast group-hover:translate-x-2">
        <Icon name="chevron-right" size={16} />
      </span>
    </Link>
  );
}

interface StandingProps {
  name: string;
  label: string;
  tone: Tone;
  style: { width: string };
}

function Standing({ name, label, tone, style }: StandingProps) {
  return (
    <span
      className="hidden items-center gap-8 type-body-s desktop:flex"
      style={style}
    >
      <span aria-hidden className={cx("size-12 rounded-round", MARK[tone])} />
      <span className="sr-only">{name}:</span>
      {label}
    </span>
  );
}
