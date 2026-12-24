import { countsInStatistics } from "@/core";
import { Button, Menu, SettingsRow, SettingsSection, showToast } from "@/ui";
import { gameChecks, useCurrentAccount, useGameChecks } from "../game-checks";
import {
  getPeriod,
  type Period,
  PERIODS,
  savePeriod,
  usePeriod,
} from "../period";
import { useSavedGames } from "../saved-games";

/** How far back the games go that the app loads and counts. */
export function PeriodSetting() {
  const { shown } = useCurrentAccount();
  const period = usePeriod();
  const saved = useSavedGames(shown);
  const { phase } = useGameChecks();
  if (!period) return null;

  const change = async (next: Period) => {
    if (next === period) return;
    try {
      await savePeriod(next);
    } catch (error) {
      console.error(error);
      showToast({ message: "Couldn’t save that. Try again.", tone: "error" });
      return;
    }
    gameChecks.stop();
    gameChecks.start(shown);
  };

  const games = saved?.games.filter(countsInStatistics).length;
  const isLoading = phase === "idle" || phase === "collecting";
  return (
    <SettingsSection title="Your games">
      <SettingsRow
        lead={{ icon: "clock" }}
        title={getPeriod(period).label}
        detail={
          games === undefined
            ? "Counting your games"
            : `${games.toLocaleString("en-GB")} ${games === 1 ? "game" : "games"}${
                gameChecks.getState().accounts && isLoading ? " so far" : ""
              }`
        }
        action={
          <Menu
            align="end"
            trigger={<Button size="small" label="Change" />}
            items={PERIODS.map(({ value, label }) => ({
              label,
              selected: value === period,
              onSelect: () => void change(value),
            }))}
          />
        }
      />
    </SettingsSection>
  );
}
