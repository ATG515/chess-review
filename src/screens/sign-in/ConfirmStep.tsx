import { useEffect, useRef, useState } from "react";
import type { PlayerProfile, TimeClass } from "@/core";
import { findPlayer } from "@/lib/games";
import { Button, Headline, PlayerCard, showToast } from "@/ui";
import { SITES } from "../sites";
import type { PlayerFound } from "./UsernameStep";

const RATINGS: [TimeClass, string][] = [
  ["rapid", "Rapid"],
  ["blitz", "Blitz"],
  ["bullet", "Bullet"],
  ["classical", "Classical"],
  ["daily", "Daily"],
];

const topRatings = ({ ratings }: PlayerProfile) =>
  RATINGS.flatMap(([timeClass, label]) => {
    const rating = ratings[timeClass]?.rating;
    return rating === undefined ? [] : [{ label, rating }];
  }).slice(0, 3);

export function ConfirmStep({
  result,
  onResult,
  onConfirm,
  onOther,
}: {
  result: PlayerFound;
  /** After "Check again". */
  onResult: (result: PlayerFound) => void;
  onConfirm: () => Promise<void>;
  onOther: () => void;
}) {
  const { player } = result;
  const { name } = SITES[player.site];
  const [isBusy, setIsBusy] = useState(false);
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);

  const checkAgain = async () => {
    const controller = new AbortController();
    request.current = controller;
    setIsBusy(true);
    try {
      const next = await findPlayer(
        player.site,
        player.username,
        controller.signal
      );
      if (controller.signal.aborted) return;
      if (next.status === "found") onResult(next);
      else if (next.status === "not-answering") {
        showToast({
          message: `${name} isn’t answering. Try again in a minute.`,
          tone: "error",
        });
      } else showToast({ message: "No games yet" });
    } catch (error) {
      if (!controller.signal.aborted) console.error(error);
    } finally {
      if (!controller.signal.aborted) setIsBusy(false);
    }
  };

  const confirm = async () => {
    setIsBusy(true);
    try {
      await onConfirm();
    } catch (error) {
      console.error(error);
      setIsBusy(false);
      showToast({
        message: "This browser can’t save games. Try another one.",
        tone: "error",
      });
    }
  };

  const hasGames = result.status === "found";
  return (
    <>
      <Headline
        first="Found you."
        second={hasGames ? "Is this right?" : "No games yet."}
      />
      <PlayerCard
        username={player.username}
        site={name}
        ratings={topRatings(player)}
        note={hasGames ? undefined : `Play one on ${name}, then check again.`}
      />
      <div className="flex flex-col gap-8">
        {hasGames ? (
          <>
            <Button
              variant="primary"
              size="large"
              label="Yes, read my games"
              trailingIcon="arrow-right"
              fullWidth
              loading={isBusy}
              onClick={confirm}
            />
            <Button
              variant="ghost"
              size="large"
              label="Use another username"
              fullWidth
              onClick={onOther}
            />
          </>
        ) : (
          <>
            <Button
              variant="primary"
              size="large"
              label="Use another username"
              trailingIcon="arrow-right"
              fullWidth
              onClick={onOther}
            />
            <Button
              variant="ghost"
              size="large"
              label="Check again"
              fullWidth
              loading={isBusy}
              onClick={checkAgain}
            />
          </>
        )}
      </div>
    </>
  );
}
