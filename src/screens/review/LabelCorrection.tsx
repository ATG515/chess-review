import type { MoveQuality } from "@/core";
import { Button, Menu, type MenuEntry, qualityName } from "@/ui";

/** "Forced" is left out: whether there was another move is a fact. */
const CHOICES = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
  "book",
] as const satisfies MoveQuality[];

export interface LabelCorrectionProps {
  /** What the app calls the move. */
  ours: MoveQuality;
  /** What the player would call it, once they said so. */
  yours?: MoveQuality;
  /** Without a quality, the correction is taken back. */
  onCorrect: (quality?: MoveQuality) => void;
}

/** Lets the player say what a move should have been called. */
export function LabelCorrection({
  ours,
  yours,
  onCorrect,
}: LabelCorrectionProps) {
  if (ours === "forced") return null;
  const items: MenuEntry[] = CHOICES.filter((quality) => quality !== ours).map(
    (quality) => ({
      label: qualityName(quality),
      selected: quality === yours,
      onSelect: () => onCorrect(quality),
    })
  );
  if (yours) {
    items.push("divider", {
      label: "Remove my answer",
      onSelect: () => onCorrect(),
    });
  }
  return (
    <Menu
      align="end"
      trigger={
        <Button
          size="small"
          variant="ghost"
          label={
            yours ? `You said ${qualityName(yours)}` : "This label looks wrong"
          }
          trailingIcon="chevron-down"
        />
      }
      items={items}
    />
  );
}
