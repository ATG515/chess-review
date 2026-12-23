import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import {
  ConditionsCard,
  FormCard,
  GameFlowCard,
  GamesSoFarCard,
  Headline,
  InsightCard,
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
import { StoppedCard } from "./StoppedCard";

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
      <Headline size="screen" first={headline.title} second={headline.accent} />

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
          {view.insights.length > 0 && (
            <section className="flex flex-col gap-12 desktop:gap-16">
              <h2 className="type-h3 text-primary">What costs you games</h2>
              <div
                className={
                  view.insights.length === 2
                    ? "grid gap-16 desktop:grid-cols-2"
                    : "grid gap-16 desktop:grid-cols-3"
                }
              >
                {view.insights.map(({ id, ...insight }) => (
                  <InsightCard key={id} {...insight} />
                ))}
              </div>
            </section>
          )}
          <section className="flex flex-col gap-12 desktop:gap-16">
            <h2 className="type-h3 text-primary">How you’re playing</h2>
            <div className="grid gap-16 desktop:grid-cols-3">
              <div
                className={
                  view.conditions ? "desktop:col-span-2" : "desktop:col-span-3"
                }
              >
                <FormCard {...view.form} />
              </div>
              {view.conditions && <ConditionsCard {...view.conditions} />}
            </div>
          </section>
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
      return <StoppedCard {...view} onRetry={onRetry} />;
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
