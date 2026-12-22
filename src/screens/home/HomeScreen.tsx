import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import {
  Button,
  GameFlowCard,
  GamesSoFarCard,
  LastGamesCard,
  RatingsCard,
  RatingsSummary,
  ReadingCard,
  RecentGames,
  type Stage,
  StageCard,
  StageList,
} from "@/ui";
import type { HomeView } from "./describeHome";

export interface HomeScreenProps {
  view: HomeView;
  /** Starts the check again after it stopped. */
  onRetry: () => void;
  /** Shown after the first card on phones, such as "Save your progress". */
  notice?: ReactNode;
}

export function HomeScreen({ view, onRetry, notice }: HomeScreenProps) {
  const { headline, ratings, mainRating, recent } = view;
  return (
    <div className="flex flex-col gap-16 desktop:gap-32">
      <h1 className="flex flex-col gap-x-8 px-4 pb-8 desktop:flex-row desktop:flex-wrap desktop:items-baseline desktop:p-0">
        <span className="type-h2 text-primary tablet:type-h1">
          {headline.title}{" "}
        </span>
        <span className="type-accent-m text-accent">{headline.accent}</span>
      </h1>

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
            <RatingsCard ratings={ratings} initialOpen={mainRating} />
          ))}
      </div>

      {view.kind === "patterns" && (
        <div className="flex flex-col gap-16 transition-opacity motion-panel desktop:gap-32 starting:opacity-0">
          <GameFlowCard {...view.flow} />
          <Stages stages={view.stages} />
        </div>
      )}

      {recent.games.length > 0 && (
        <div data-slide>
          <RecentGames
            title={recent.title}
            games={recent.games}
            allGamesHref={routes.games}
          />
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
      return (
        <section
          role="status"
          className="flex h-full flex-col items-start justify-between gap-20 rounded-2xl bg-ink p-20 text-on-ink desktop:p-32"
        >
          <div className="flex flex-col gap-12">
            <h2 className="type-h2">{view.title}</h2>
            <p className="type-body-m text-on-ink-muted">{view.body}</p>
          </div>
          <Button
            label="Try again"
            variant="primary"
            leadingIcon="refresh"
            onClick={onRetry}
          />
        </section>
      );
  }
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
