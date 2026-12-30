import { FillBar } from "../lib/FillBar";

export interface StepBarProps {
  /** What the steps are, read aloud: "Moves to practise". */
  label: string;
  /** The one the player is at, from 1. */
  step: number;
  total: number;
}

/** How far the player is in a set, up to and with the step they are at. */
export const StepBar = ({ label, step, total }: StepBarProps) => (
  <div role="img" aria-label={`${label}: ${step} of ${total}`}>
    <FillBar fills={[{ share: step / total, className: "bg-signal" }]} />
  </div>
);
