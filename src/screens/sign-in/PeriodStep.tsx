import { useState } from "react";
import { isMobileDevice } from "@/lib/engine/shared";
import { Button, ChoiceList, Headline, showToast } from "@/ui";
import { getMsPerGame } from "../game-checks";
import {
  countGames,
  describeCount,
  type Period,
  suggestPeriod,
  usePeriod,
} from "../period";
import type { FirstGames } from "./useFirstGames";

/** How far back to look, with what that means for this player. */
export function PeriodStep({
  first = { games: [], next: null, isDone: false },
  isAdding,
  onConfirm,
}: {
  first?: FirstGames;
  /** Someone with games here already has a period, and it is for all of them. */
  isAdding: boolean;
  onConfirm: (period: Period) => Promise<void>;
}) {
  const saved = usePeriod();
  const [chosen, setChosen] = useState<Period>();
  const [isBusy, setIsBusy] = useState(false);

  // When the site stops, what is here is all there is to count.
  const counts = countGames(first.games, first.isDone);
  const period =
    chosen ??
    (isAdding && saved ? saved : suggestPeriod(counts, isMobileDevice()));

  const confirm = async () => {
    setIsBusy(true);
    try {
      await onConfirm(period);
    } catch (error) {
      console.error(error);
      setIsBusy(false);
      showToast({
        message: "This browser can’t save games. Try another one.",
        tone: "error",
      });
    }
  };

  return (
    <>
      <Headline first="How far back" second="should we look?" />
      <ChoiceList
        label="How far back"
        items={counts.map((item) => {
          const { count, detail } = describeCount(item, getMsPerGame());
          return { value: item.value, label: item.label, note: count, detail };
        })}
        value={period}
        onChange={setChosen}
      />
      <div className="flex flex-col gap-12">
        <Button
          variant="primary"
          size="large"
          label="Read my games"
          trailingIcon="arrow-right"
          fullWidth
          loading={isBusy}
          onClick={confirm}
        />
        <p className="text-center type-body-s text-secondary">
          You can change this in Settings. You can use the app while we check.
        </p>
      </div>
    </>
  );
}
