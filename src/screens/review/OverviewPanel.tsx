import type { GameAnalysis, GameRecord } from "@/core";
import type { GameSummary } from "@/lib/explain";
import { GameStages, GameStory, QualityTable, ScoreCard } from "@/ui";
import { countQualities, nearSide, otherSide, playerName } from "./describe";
import type { StageOfGame } from "./stages";

export function OverviewPanel({
  game,
  analysis,
  stages,
  summary,
}: {
  game: GameRecord;
  analysis: GameAnalysis;
  stages: StageOfGame[];
  /** Missing for the moment it takes to write it. */
  summary?: GameSummary;
}) {
  const near = nearSide(game);
  const far = otherSide(near);
  return (
    <div className="flex flex-col gap-20">
      {summary && (
        <GameStory headline={summary.headline} story={summary.story} />
      )}
      <div className="grid grid-cols-2 gap-12">
        {[near, far].map((side) => (
          <ScoreCard
            key={side}
            name={playerName(game, side)}
            side={side}
            accuracy={analysis.accuracy[side]}
            rating={game[side].rating}
            playedLike={analysis.playedLike?.[side]}
          />
        ))}
      </div>
      <QualityTable
        players={[playerName(game, near), playerName(game, far)]}
        counts={[countQualities(analysis, near), countQualities(analysis, far)]}
      />
      {stages.length > 0 && <GameStages stages={stages} />}
    </div>
  );
}
