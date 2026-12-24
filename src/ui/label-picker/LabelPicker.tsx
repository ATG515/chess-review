import { RadioGroup } from "@base-ui/react/radio-group";
import type { MoveQuality } from "@/core";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { ChoiceCard } from "../lib/ChoiceCard";

/** "Forced" is left out: whether there was another move is a fact. */
const LABELS = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
] as const satisfies MoveQuality[];

export interface LabelPickerProps {
  /** The question it answers, read aloud. */
  label: string;
  value: MoveQuality;
  onChange: (quality: MoveQuality) => void;
}

/** Every name a move can have, to pick one. */
export function LabelPicker({ label, value, onChange }: LabelPickerProps) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as MoveQuality)}
      className="grid grid-cols-3 gap-8"
    >
      {LABELS.map((quality) => (
        <ChoiceCard key={quality} value={quality} label={qualityName(quality)}>
          <span className="relative flex min-w-0 flex-1 flex-col items-center gap-8 py-12">
            <ClassificationBadge quality={quality} size="medium" />
            <span className="type-label-s">{qualityName(quality)}</span>
          </span>
        </ChoiceCard>
      ))}
    </RadioGroup>
  );
}
