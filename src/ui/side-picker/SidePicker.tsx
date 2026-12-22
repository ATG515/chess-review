import { RadioGroup } from "@base-ui/react/radio-group";
import { useId } from "react";
import type { Side } from "@/core";
import { ChoiceCard } from "../lib/ChoiceCard";
import { Piece } from "../piece/Piece";

export type SideChoice = Side | "random";

export interface SidePickerProps {
  value: SideChoice;
  onChange: (side: SideChoice) => void;
}

const SIDES: { value: SideChoice; label: string; kings: Side[] }[] = [
  { value: "white", label: "White", kings: ["white"] },
  { value: "black", label: "Black", kings: ["black"] },
  { value: "random", label: "Random", kings: ["white", "black"] },
];

export function SidePicker({ value, onChange }: SidePickerProps) {
  const heading = useId();
  return (
    <div className="flex flex-col gap-stack-gap">
      <span id={heading} className="type-label-m text-primary">
        You play
      </span>
      <RadioGroup
        aria-labelledby={heading}
        value={value}
        onValueChange={(next) => onChange(next as SideChoice)}
        className="grid grid-cols-3 gap-stack-gap"
      >
        {SIDES.map(({ value: side, label, kings }) => (
          <ChoiceCard key={side} value={side} label={label}>
            <span className="relative flex min-w-0 flex-1 flex-col items-center gap-8 py-12">
              <span className="flex justify-center">
                {kings.map((color, i) => (
                  <span
                    key={color}
                    className={i ? "-ml-12 size-48" : "size-48"}
                  >
                    <Piece color={color} type="king" />
                  </span>
                ))}
              </span>
              <span className="type-label-s">{label}</span>
            </span>
          </ChoiceCard>
        ))}
      </RadioGroup>
    </div>
  );
}
