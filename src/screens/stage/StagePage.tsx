import { useRouter } from "next/router";
import { useEffect, useMemo } from "react";
import { routes } from "@/config/routes";
import { getStageDetails } from "@/lib/stats";
import { EmptyState } from "@/ui";
import { useFrame } from "../frame";
import {
  useCountedGames,
  useCurrentAccount,
  useStartChecks,
} from "../game-checks";
import { useSolved } from "../saved-games";
import { useTimeClass } from "../time-class";
import { isStage, type StageName, STAGES } from "./stages";
import { StageHeader, StageScreen } from "./StageScreen";

/** Reads which stage from the address. Sends new players to sign in. */
export function StagePage() {
  const router = useRouter();
  const { stage } = router.query;
  const isUnknown = router.isReady && !isStage(stage);
  useEffect(() => {
    if (isUnknown) void router.replace(routes.home);
    // Only when that becomes known. The router is a new object on each page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnknown]);
  // Another stage starts from its own biggest bar.
  return isStage(stage) ? <OneStage key={stage} stage={stage} /> : null;
}

function OneStage({ stage }: { stage: StageName }) {
  const title = STAGES.find(({ id }) => id === stage)?.title ?? "";
  useFrame({ title });
  const { replace } = useRouter();
  const { ready, account, shown } = useCurrentAccount();
  const solved = useSolved();
  const timeClass = useTimeClass();
  const saved = useCountedGames(shown, timeClass);
  const isNew = ready && !account;

  useEffect(() => {
    if (isNew) void replace(routes.login);
  }, [isNew, replace]);
  useStartChecks();

  const details = useMemo(
    () =>
      saved &&
      solved &&
      timeClass !== undefined &&
      getStageDetails(stage, saved.games, saved.measures, solved, timeClass),
    [stage, saved, solved, timeClass]
  );

  if (!saved || !solved || timeClass === undefined) {
    return <div role="region" aria-busy aria-label={`Loading ${title}`} />;
  }
  if (!details) {
    return (
      <div className="flex flex-col gap-32">
        <StageHeader title={title} current={stage} />
        <EmptyState
          icon="target"
          title="Not enough games"
          accent="just yet."
          body="This fills up once ten of your games are checked."
          action={{ label: "Back to Home", href: routes.home }}
        />
      </div>
    );
  }
  return <StageScreen details={details} solved={solved} />;
}
