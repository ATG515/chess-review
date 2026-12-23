import { useRouter } from "next/router";
import { useState } from "react";
import { routes } from "@/config/routes";
import type { SolvedMoments, StageDetails } from "@/lib/stats";
import {
  FilterChips,
  Headline,
  Icon,
  IconButton,
  Menu,
  AllClearCard,
  MistakeCard,
  OpeningChart,
  StageChart,
  TaskCard,
} from "@/ui";
import { ALL, describeStage, type StageChoice } from "./describeStage";
import { STAGES } from "./stages";

export interface StageScreenProps {
  details: StageDetails;
  /** What the player has found while practising. */
  solved?: SolvedMoments;
}

/** One stage of the game up close: where it goes wrong, and what to practise. */
export function StageScreen({ details, solved }: StageScreenProps) {
  const [choice, setChoice] = useState<StageChoice>({});
  const view = describeStage(details, choice, solved);
  const { headline, filters, chart, openings, mistake, tasks } = view;
  const { next } = view.empty;

  return (
    <div className="flex flex-col gap-16 desktop:gap-32">
      <StageHeader title={view.title} current={details.stage} />
      <Headline size="screen" first={headline.first} second={headline.second} />

      {(chart ?? openings) && (
        <div className="grid gap-16 desktop:grid-cols-3">
          <section
            aria-label={view.title}
            className="flex min-w-0 flex-col gap-16 rounded-2xl bg-surface p-16 shadow-elevation-1 tablet:gap-24 tablet:px-28 tablet:py-24 desktop:col-span-2"
          >
            {filters.length > 0 && (
              <FilterChips
                label="Show"
                chips={filters}
                value={view.filter}
                onChange={(value) =>
                  setChoice({ filter: value === ALL ? undefined : value })
                }
              />
            )}
            {openings && (
              <OpeningChart
                {...openings}
                onSelect={(group) => setChoice({ filter: view.filter, group })}
              />
            )}
            {chart && (
              <div className="mt-auto">
                <StageChart
                  bars={chart.bars}
                  selected={chart.selected}
                  onSelect={(group) =>
                    setChoice({ filter: choice.filter, group })
                  }
                />
              </div>
            )}
          </section>
          {mistake ? (
            <MistakeCard
              {...mistake}
              onPrevious={() => setChoice({ ...choice, move: view.previous })}
              onNext={() => setChoice({ ...choice, move: view.next })}
            />
          ) : (
            <AllClearCard
              {...view.empty}
              next={
                next && {
                  label: next.label,
                  onSelect: () => setChoice(next.choice),
                }
              }
            />
          )}
        </div>
      )}

      {tasks.cards.length > 0 && (
        <section className="flex flex-col gap-16">
          <h2 className="px-4 type-h3 text-primary tablet:px-0">
            {tasks.title}
          </h2>
          <div className="grid gap-16 desktop:auto-cols-fr desktop:grid-flow-col">
            {tasks.cards.map(({ id, ...card }) => (
              <TaskCard key={id} {...card} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Back to Home, and the way to the other two stages. */
export function StageHeader({
  title,
  current,
}: {
  title: string;
  current: StageDetails["stage"];
}) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-4">
      <IconButton
        icon="arrow-left"
        label="Back to Home"
        variant="secondary"
        onClick={() => void router.push(routes.home)}
      />
      <Menu
        trigger={
          <button
            type="button"
            className="relative hit-area flex h-control-md cursor-pointer items-center gap-4 rounded-md pr-8 pl-12 type-title-l text-primary focus-ring wash"
          >
            <span className="sr-only">Stage: </span>
            {title}
            <Icon name="chevron-down" size={20} />
          </button>
        }
        items={STAGES.map((stage) => ({
          label: stage.title,
          selected: stage.id === current,
          // Going back leads to Home, not through every stage looked at.
          onSelect: () => void router.replace(routes.stage(stage.id)),
        }))}
      />
    </div>
  );
}
