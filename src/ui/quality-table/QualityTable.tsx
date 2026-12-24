import { type Ref, useEffect, useRef, useState } from "react";
import type { MoveQuality } from "@/core";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";
import { Tooltip } from "../tooltip/Tooltip";

/** The moves of each kind, by their place in the game. Missing means none. */
export type MovesByQuality = Partial<Record<MoveQuality, number[]>>;

export interface QualityTableProps {
  /** The two players, yours first. Yours is on the left. */
  players: [string, string];
  /** Their moves, in the same order. */
  moves: [MovesByQuality, MovesByQuality];
  /** The move on the board. */
  current?: number;
  /** Puts a move on the board. The same number again gives the next one. */
  onSelect: (move: number) => void;
}

const ORDER: MoveQuality[] = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "forced",
  "inaccuracy",
  "mistake",
  "blunder",
];

export function QualityTable({
  players,
  moves,
  current,
  onSelect,
}: QualityTableProps) {
  const [pressed, setPressed] = useState<{
    player: number;
    quality: MoveQuality;
  }>();
  const button = useRef<HTMLButtonElement>(null);

  // A click anywhere else lets go of the number. It listens for the release,
  // which a scroll never sends, so scrolling up to the board keeps the place.
  useEffect(() => {
    if (!pressed) return;
    const onPointerUp = ({ target }: PointerEvent) => {
      if (!button.current?.contains(target as Node)) setPressed(undefined);
    };
    window.addEventListener("pointerup", onPointerUp, true);
    return () => window.removeEventListener("pointerup", onPointerUp, true);
  }, [pressed]);

  return (
    <table className="mx-auto w-menu table-fixed border-collapse">
      <thead>
        <tr>
          <PlayerName name={players[0]} />
          <th
            scope="col"
            className="w-64 pb-4 text-center type-title-m text-primary"
          >
            Moves
          </th>
          <PlayerName name={players[1]} />
        </tr>
      </thead>
      <tbody>
        {ORDER.map((quality) => {
          const count = (player: 0 | 1) => {
            const list = moves[player][quality] ?? [];
            const isPressed =
              pressed?.player === player && pressed.quality === quality;
            // Back to -1 when the board has moved on to something else.
            const at =
              isPressed && current !== undefined ? list.indexOf(current) : -1;
            return (
              <td className="text-center">
                {list.length ? (
                  <Count
                    ref={isPressed ? button : undefined}
                    label={`${qualityName(quality)}, ${players[player]}`}
                    at={at}
                    total={list.length}
                    onPress={() => {
                      setPressed({ player, quality });
                      onSelect(list[(at + 1) % list.length]);
                    }}
                  />
                ) : (
                  <span className="text-tertiary">0</span>
                )}
              </td>
            );
          };
          return (
            <tr
              key={quality}
              className="h-36 border-t border-subtle type-mono-clock-m"
            >
              {count(0)}
              <th scope="row">
                <Tooltip label={qualityName(quality)} showOnPress>
                  <button
                    type="button"
                    aria-label={qualityName(quality)}
                    className="mx-auto grid size-32 place-items-center rounded-round focus-ring"
                  >
                    <ClassificationBadge quality={quality} size="medium" />
                  </button>
                </Tooltip>
              </th>
              {count(1)}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function PlayerName({ name }: { name: string }) {
  return (
    <th
      scope="col"
      className="truncate px-8 pb-4 text-center type-caption text-secondary"
    >
      {name}
    </th>
  );
}

/** "12", or "3/12" while the third of them is on the board. */
function Count({
  ref,
  label,
  at,
  total,
  onPress,
}: {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  at: number;
  total: number;
  onPress: () => void;
}) {
  const isOn = at >= 0;
  const text = isOn ? `${at + 1}/${total}` : `${total}`;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${label}: ${text}`}
      onClick={onPress}
      className={cx(
        "h-28 min-w-28 cursor-pointer rounded-sm px-8 text-center focus-ring transition-colors motion-fast",
        isOn ? "bg-ink text-on-ink" : "text-primary wash"
      )}
    >
      {text}
    </button>
  );
}
