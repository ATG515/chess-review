import type { GameAnalysis, GameRecord } from "@/core";
import type { GameSummary } from "@/lib/explain";
import { GameStory, QualityTable, ScoreCard } from "@/ui";
import {
  countQualities,
  moveLabel,
  nearSide,
  otherSide,
  playerName,
} from "./describe";

export function OverviewPanel({
  game,
  analysis,
  summary,
  onGoTo,
}: {
  game: GameRecord;
  analysis: GameAnalysis;
  /** Missing for the moment it takes to write it. */
  summary?: GameSummary;
  onGoTo: (ply: number) => void;
}) {
  const near = nearSide(game);
  const far = otherSide(near);
  return (
    <div className="flex flex-col gap-20">
      {summary && (
        <GameStory
          headline={summary.headline}
          story={summary.story}
          lessons={summary.lessons.map(({ ply, ...lesson }) => ({
            ...lesson,
            move: moveLabel(game, ply, game.moves[ply - 1]),
            onOpen: () => onGoTo(ply),
          }))}
        />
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
    </div>
  );
}
