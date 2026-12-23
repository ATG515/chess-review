import type { GameAnalysis, GameRecord } from "@/core";
import { QualityTable, ScoreCard } from "@/ui";
import { countQualities, nearSide, otherSide, playerName } from "./describe";

export function OverviewPanel({
  game,
  analysis,
}: {
  game: GameRecord;
  analysis: GameAnalysis;
}) {
  const near = nearSide(game);
  const far = otherSide(near);
  return (
    <div className="flex flex-col gap-20">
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
    </div>
  );
}
