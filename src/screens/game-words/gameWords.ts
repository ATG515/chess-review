import {
  type GameEnding,
  type GameOutcome,
  type GameRecord,
  outcomeForUser,
} from "@/core";

const ENDINGS: Record<
  Exclude<GameOutcome, "draw">,
  Partial<Record<GameEnding, string>>
> = {
  win: {
    checkmate: "You won by checkmate",
    resignation: "They resigned",
    time: "They ran out of time",
    abandoned: "They left the game",
  },
  loss: {
    checkmate: "You lost by checkmate",
    resignation: "You resigned",
    time: "You ran out of time",
    abandoned: "You left the game",
  },
};

const DRAWS: Partial<Record<GameEnding, string>> = {
  stalemate: "Draw by stalemate",
  repetition: "Draw by repetition",
  "insufficient-material": "Draw, too few pieces left",
  "fifty-moves": "Draw by the 50-move rule",
  agreement: "Draw by agreement",
  time: "Draw, time ran out",
};

const SHORT_GAME_MOVES = 10;

/** How the game ended, from the player's side: "They resigned". */
export const describeEnding = (
  game: Pick<GameRecord, "userSide" | "winner" | "ending" | "moves">
): string => {
  const outcome = outcomeForUser(game);
  if (!outcome) return "Finished";
  if (outcome === "draw") return DRAWS[game.ending] ?? "Draw";

  const moves = Math.ceil(game.moves.length / 2);
  if (game.ending === "abandoned" && moves > 0 && moves < SHORT_GAME_MOVES) {
    const who = outcome === "win" ? "They" : "You";
    return `${who} left after ${moves} ${moves === 1 ? "move" : "moves"}`;
  }
  return (
    ENDINGS[outcome][game.ending] ??
    (outcome === "win" ? "You won" : "You lost")
  );
};

/** "today", "yesterday", "19 Dec", or "19 Dec 2025" in another year. */
export const describeDay = (isoDate: string, now: Date): string => {
  const date = new Date(isoDate);
  const daysAgo = (days: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  if (date >= daysAgo(0) && date < daysAgo(-1)) return "today";
  if (date >= daysAgo(1) && date < daysAgo(0)) return "yesterday";
  return describeDate(isoDate, now);
};

/** "19 Dec", or "19 Dec 2025" in another year. */
export const describeDate = (isoDate: string, now: Date): string => {
  const date = new Date(isoDate);
  const month = date.toLocaleDateString("en-GB", { month: "short" });
  // Some browsers write "Sept".
  const day = `${date.getDate()} ${month.slice(0, 3)}`;
  return date.getFullYear() === now.getFullYear()
    ? day
    : `${day} ${date.getFullYear()}`;
};

/** "9:39 pm", on the device's clock. */
export const describeTime = (isoDate: string): string => {
  const date = new Date(isoDate);
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${date.getHours() % 12 || 12}:${minutes} ${date.getHours() < 12 ? "am" : "pm"}`;
};
