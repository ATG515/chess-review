import { type Ref, useEffect, useRef, useState } from "react";
import type { MoveQuality } from "@/core";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";

/** The moves of each kind, by their place in the game. Missing means none. */
export type MovesByQuality = Partial<Record<MoveQuality, number[]>>;

export interface QualityTableProps {
  /** The two players, yours first. */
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
  "miss",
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
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr>
          <th scope="col" className="pb-4 text-left type-title-m text-primary">
            Moves by quality
          </th>
          {players.map((name) => (
            <th
              key={name}
              scope="col"
              className="w-76 truncate px-8 pb-4 text-right type-caption text-secondary"
            >
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ORDER.map((quality) => (
          <tr
            key={quality}
            className="h-36 border-t border-subtle type-mono-clock-m"
          >
            <th scope="row" className="text-left type-label-m text-primary">
              <span className="flex items-center gap-12">
                <ClassificationBadge quality={quality} size="medium" />
                {qualityName(quality)}
              </span>
            </th>
            {moves.map(({ [quality]: list = [] }, player) => {
              const isPressed =
                pressed?.player === player && pressed.quality === quality;
              // Back to -1 when the board has moved on to something else.
              const at =
                isPressed && current !== undefined ? list.indexOf(current) : -1;
              return (
                <td key={player} className="text-right">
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
                    <span className="px-8 text-tertiary">0</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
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
        "h-28 min-w-28 cursor-pointer rounded-sm px-8 text-right focus-ring transition-colors motion-fast",
        isOn ? "bg-ink text-on-ink" : "text-primary wash"
      )}
    >
      {text}
    </button>
  );
}
