import type { GameEnding, GameOutcome } from "@/core";
import { Button } from "../button/Button";

export interface GameResultProps {
  /** From the player's own side. */
  outcome: GameOutcome;
  ending: GameEnding;
  /** The finished game's review. Leave it out when there is nothing to review. */
  reviewHref?: string;
  /** Shown in place of the review when the game couldn't be saved. */
  problem?: { text: string; onRetry: () => void };
  onPlayAgain: () => void;
  /** On phones, where the panel under the moves isn't there. */
  onChangeLevel?: () => void;
  layout?: "panel" | "phone";
}

const OUTCOME: Record<GameOutcome, string> = {
  win: "You won",
  loss: "You lost",
  draw: "Draw",
};

const ENDING: Record<GameEnding, string> = {
  checkmate: "by checkmate.",
  resignation: "by resignation.",
  time: "on time.",
  abandoned: "by leaving.",
  stalemate: "by stalemate.",
  repetition: "by repetition.",
  "insufficient-material": "by too few pieces.",
  "fifty-moves": "by the 50-move rule.",
  agreement: "by agreement.",
  unknown: "",
};

export function GameResult({
  outcome,
  ending,
  reviewHref,
  problem,
  onPlayAgain,
  onChangeLevel,
  layout = "panel",
}: GameResultProps) {
  const phone = layout === "phone";
  return (
    <section
      aria-label="Result"
      className={
        phone
          ? "flex flex-col gap-20 rounded-xl bg-ink p-16"
          : "flex flex-col gap-24 rounded-lg bg-ink p-24"
      }
    >
      <h2 className="flex flex-wrap items-baseline gap-x-8">
        <span className="type-h2 text-on-ink">{OUTCOME[outcome]}</span>{" "}
        <span className="type-accent-m text-signal tablet:type-accent-s">
          {ENDING[ending]}
        </span>
      </h2>
      {problem && (
        <p role="alert" className="type-body-m text-on-ink">
          {problem.text}
        </p>
      )}
      <div className="flex flex-wrap gap-8">
        {problem ? (
          <Button
            variant="primary"
            size="large"
            label="Try again"
            onClick={problem.onRetry}
            fullWidth={phone}
          />
        ) : (
          reviewHref && (
            <Button
              variant="primary"
              size="large"
              label="Review this game"
              trailingIcon="arrow-right"
              href={reviewHref}
              fullWidth={phone}
            />
          )
        )}
        {phone ? (
          <>
            <div className="flex-1">
              <Button label="Play again" onClick={onPlayAgain} fullWidth />
            </div>
            {onChangeLevel && (
              <div className="flex-1">
                <Button
                  label="Change level"
                  onClick={onChangeLevel}
                  fullWidth
                />
              </div>
            )}
          </>
        ) : (
          <Button size="large" label="Play again" onClick={onPlayAgain} />
        )}
      </div>
    </section>
  );
}
