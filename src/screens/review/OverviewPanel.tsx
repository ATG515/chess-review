import type { GameAnalysis, GameRecord } from "@/core";
import type { GameSummary } from "@/lib/explain";
import { GameStages, GameStory, QualityTable, ScoreCard } from "@/ui";
import { movesByQuality, nearSide, otherSide, playerName } from "./describe";
import type { StageOfGame } from "./stages";

export function OverviewPanel({
  game,
  analysis,
  stages,
  summary,
  current,
  onShow,
}: {
  game: GameRecord;
  analysis: GameAnalysis;
  stages: StageOfGame[];
  /** Missing for the moment it takes to write it. */
  summary?: GameSummary;
  /** The move on the board. */
  current?: number;
  onShow: (ply: number) => void;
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
        moves={[movesByQuality(analysis, near), movesByQuality(analysis, far)]}
        current={current}
        onSelect={onShow}
      />
      {stages.length > 0 && <GameStages stages={stages} />}
    </div>
  );
}
