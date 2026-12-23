import { useMemo } from "react";
import type { GameAnalysis, GameRecord } from "@/core";
import type { GameSummary, GameToExplain } from "@/lib/explain";
import { GameStages, GameStory, QualityTable, ScoreCard } from "@/ui";
import {
  countQualities,
  moveLabel,
  nearSide,
  otherSide,
  playerName,
} from "./describe";
import { stagesOf } from "./stages";

export function OverviewPanel({
  game,
  analysis,
  toExplain,
  summary,
  onGoTo,
}: {
  game: GameRecord;
  analysis: GameAnalysis;
  toExplain?: GameToExplain;
  /** Missing for the moment it takes to write it. */
  summary?: GameSummary;
  onGoTo: (ply: number) => void;
}) {
  const near = nearSide(game);
  const far = otherSide(near);
  const stages = useMemo(
    () => (toExplain ? stagesOf(game, toExplain) : []),
    [game, toExplain]
  );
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
      {stages.length > 0 && (
        <GameStages
          stages={stages.map(({ goTo, ...stage }) => ({
            ...stage,
            onOpen: goTo ? () => onGoTo(goTo) : undefined,
          }))}
        />
      )}
    </div>
  );
}
