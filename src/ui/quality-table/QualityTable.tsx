import type { MoveQuality } from "@/core";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";

export interface QualityTableProps {
  /** The two players, yours first. */
  players: [string, string];
  /** How many moves of each kind, in the same order. Missing means none. */
  counts: [
    Partial<Record<MoveQuality, number>>,
    Partial<Record<MoveQuality, number>>,
  ];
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

export function QualityTable({ players, counts }: QualityTableProps) {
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
              className="w-76 truncate pb-4 pl-8 text-right type-caption text-secondary"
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
            {counts.map((count, i) => (
              <td
                key={i}
                className={cx(
                  "text-right",
                  count[quality] ? "text-primary" : "text-tertiary"
                )}
              >
                {count[quality] ?? 0}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
