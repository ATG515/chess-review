import type { ReactNode } from "react";
import type { TimeClass } from "@/core";
import {
  GameFlowCard,
  GameRow,
  GamesSoFarCard,
  Headline,
  LastGamesCard,
  ProgressBar,
  RatingsCard,
  RatingsSummary,
  ReadingCard,
  SegmentedControl,
  type Stage,
  StageCard,
  StageList,
} from "@/ui";
import type { HomeView } from "./describeHome";
import type { GameView } from "../my-games";
import type { MoreToCome } from "./describeProgress";
import { Insight } from "./Insight";
import { StoppedCard } from "./StoppedCard";

export interface HomeScreenProps {
  view: HomeView;
  /** After the player picks rapid, blitz, bullet or classical. */
  onPickKind: (kind: TimeClass) => void;
  /** Starts the check again after it stopped. */
  onRetry: () => void;
  /** Shown after the first card on phones, such as "Save your progress". */
  notice?: ReactNode;
}

export function HomeScreen({
  view,
  onPickKind,
  onRetry,
  notice,
}: HomeScreenProps) {
  const { headline, ratings, mainRating, kinds } = view;
  const note = view.kind === "patterns" ? view.coverage : kinds?.note;
  return (
    <div className="flex flex-col gap-16 desktop:gap-32">
      <Headline size="screen" first={headline.title} second={headline.accent} />

      {view.kind === "patterns" && view.more && <MoreGames {...view.more} />}

      <div className="grid gap-16 desktop:grid-cols-3">
        <div
          // Fades from one state to the next instead of switching.
          key={view.kind}
          className={
            ratings.length
              ? "transition-opacity motion-panel desktop:col-span-2 starting:opacity-0"
              : "transition-opacity motion-panel desktop:col-span-3 starting:opacity-0"
          }
        >
          <FirstCard view={view} onRetry={onRetry} />
        </div>
        {notice && <div className="empty:hidden tablet:hidden">{notice}</div>}
        {ratings.length > 0 &&
          (view.kind === "too-few" ? (
            <RatingsSummary ratings={ratings} />
          ) : (
            <RatingsCard
              key={mainRating}
              ratings={ratings}
              initialOpen={mainRating}
            />
          ))}
      </div>

      {/* Stays in place whatever is picked, so the choice doesn't jump. */}
      {note && (
        <div className="flex flex-col gap-12 desktop:gap-16">
          <div
            data-slide
            className="flex flex-col gap-12 tablet:flex-row tablet:items-end tablet:justify-between tablet:gap-16"
          >
            <div className="flex flex-col gap-4">
              <h2 className="type-h3 text-primary">How your games go</h2>
              <p className="type-body-m text-secondary">{note}</p>
            </div>
            {kinds && (
              <div>
                <SegmentedControl
                  label="Kind of games"
                  items={kinds.items}
                  value={kinds.value}
                  onChange={onPickKind}
                />
              </div>
            )}
          </div>
          {view.kind === "patterns" && <GameFlowCard {...view.flow} />}
        </div>
      )}

      {view.kind === "reading" && view.recent.length > 0 && (
        <RecentGames games={view.recent} />
      )}

      {view.kind === "patterns" && (
        <div className="flex flex-col gap-16 transition-opacity motion-panel desktop:gap-32 starting:opacity-0">
          <Stages stages={view.stages} />
          {view.insights.length > 0 && (
            <section data-slide className="flex flex-col gap-12 desktop:gap-16">
              <h2 className="type-h3 text-primary">What costs you games</h2>
              <div
                className={
                  view.insights.length === 2
                    ? "grid gap-16 desktop:grid-cols-2"
                    : "grid gap-16 desktop:grid-cols-3"
                }
              >
                {view.insights.map((insight) => (
                  <Insight key={insight.id} insight={insight} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function FirstCard({
  view,
  onRetry,
}: Pick<HomeScreenProps, "view" | "onRetry">) {
  switch (view.kind) {
    case "reading":
      return <ReadingCard {...view.card} />;
    case "too-few":
      return <GamesSoFarCard {...view.card} />;
    case "patterns":
      return <LastGamesCard {...view.last} />;
    case "stopped":
      return <StoppedCard {...view} onRetry={onRetry} />;
  }
}

/** Says that the statistics are from some of the games, and how far it is. */
function MoreGames({ title, body, checked, toCheck }: MoreToCome) {
  return (
    <div className="flex flex-col gap-12 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-32">
      <div className="flex flex-col gap-4">
        <p className="type-title-m text-primary">{title}</p>
        <p className="type-body-m text-secondary">{body}</p>
      </div>
      <div className="w-full shrink-0 tablet:w-1/4">
        <ProgressBar
          value={(100 * checked) / toCheck}
          label={`${checked} of ${toCheck} games read`}
        />
      </div>
    </div>
  );
}

/** Something to do while the games are checked. */
function RecentGames({ games }: { games: GameView[] }) {
  return (
    <section className="flex flex-col gap-12 transition-opacity motion-panel desktop:gap-16 starting:opacity-0">
      <h2 className="type-h3 text-primary">Review a game meanwhile</h2>
      <ul className="overflow-hidden rounded-2xl bg-surface shadow-elevation-1">
        {games.map(({ id, ...game }) => (
          <li key={id} className="group/item">
            <div className="mx-16 h-1 bg-border-subtle group-first/item:hidden desktop:mx-20" />
            <GameRow {...game} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Three cards side by side. On a phone, the weakest and a list of the others. */
function Stages({ stages }: { stages: Stage[] }) {
  const weakest = stages.find(({ isWeakest }) => isWeakest);
  return (
    <>
      <div className="hidden gap-16 desktop:grid desktop:grid-cols-3">
        {stages.map((stage) => (
          <StageCard key={stage.id} {...stage} />
        ))}
      </div>
      <div className="flex flex-col gap-16 desktop:hidden">
        {weakest && <StageCard {...weakest} />}
        <StageList stages={stages.filter((stage) => stage !== weakest)} />
      </div>
    </>
  );
}
