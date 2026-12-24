import { useRouter } from "next/router";
import { useState } from "react";
import { routes } from "@/config/routes";
import type { Side } from "@/core";
import { readPastedGame, readPastedNames } from "@/lib/games";
import { progress } from "@/lib/progress";
import { Dialog, SegmentedControl, showToast, TextField } from "@/ui";
import { findOpening, loadOpenings } from "../openingNames";

type Played = Side | "neither";

const SIDES: { value: Played; label: string }[] = [
  { value: "white", label: "White" },
  { value: "black", label: "Black" },
  { value: "neither", label: "Neither" },
];

/** Takes the moves of any game, keeps it in Review games and opens its review. */
export function PasteGame({
  open,
  onClose,
  usernames,
}: {
  open: boolean;
  onClose: () => void;
  /** The player's usernames, to recognise their side. */
  usernames: string[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Played>();
  const [error, setError] = useState<string>();
  const [isOpening, setOpening] = useState(false);

  const names = readPastedNames(text);
  const isPlayer = (name: string) =>
    usernames.some((username) => username.toLowerCase() === name.toLowerCase());
  const played =
    picked ??
    (isPlayer(names.black)
      ? "black"
      : isPlayer(names.white) || names.white === "White"
        ? "white"
        : "neither");
  const hasNames = names.white !== "White" || names.black !== "Black";

  const openGame = async () => {
    setOpening(true);
    try {
      // Without the names of the openings, the game still opens.
      await loadOpenings().catch(console.error);
      const result = readPastedGame(text, { findOpening });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const { game, siteId } = result;
      // Already here from Chess.com or Lichess: no need for a second copy.
      if (siteId && (await progress.getGame(siteId))) {
        await router.push(routes.game(siteId));
        return;
      }
      await progress.saveGames([
        { ...game, userSide: played === "neither" ? null : played },
      ]);
      await router.push(routes.game(game.id));
    } catch (problem) {
      console.error(problem);
      showToast({ message: "That game couldn’t be opened", tone: "error" });
    } finally {
      setOpening(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Paste a game"
      body="Copy the moves or the PGN from any chess site or app."
      confirm={{
        label: "Review game",
        onSelect: () => void openGame(),
        loading: isOpening,
      }}
    >
      <TextField
        label="Moves"
        rows={6}
        placeholder="1. e4 e5 2. Nf3 Nc6"
        value={text}
        onChange={(next) => {
          setText(next);
          setError(undefined);
        }}
        error={error}
      />
      <div className="flex flex-col gap-8">
        <span className="type-label-s text-primary">Which side were you?</span>
        <SegmentedControl
          label="Which side were you?"
          items={SIDES}
          value={played}
          onChange={setPicked}
          fullWidth
        />
        {hasNames && (
          <p className="type-caption text-secondary">
            {names.white} has White and {names.black} has Black.
          </p>
        )}
      </div>
    </Dialog>
  );
}
