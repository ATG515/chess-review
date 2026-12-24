import { useState } from "react";
import type { MoveQuality } from "@/core";
import { Dialog, LabelPicker, qualityName, showToast } from "@/ui";

const QUESTION = "What should this move be?";

export interface LabelFeedbackProps {
  open: boolean;
  onClose: () => void;
  /** "19. Qg3" */
  move: string;
  /** What the app calls the move. */
  ours: MoveQuality;
  /** What the player said before. */
  yours?: MoveQuality;
  /** Without a quality, the player agrees with the app after all. */
  onSave: (quality?: MoveQuality) => Promise<void>;
}

/** Asks what a move should have been called. The review itself stays. */
export function LabelFeedback({
  open,
  onClose,
  move,
  ours,
  yours,
  onSave,
}: LabelFeedbackProps) {
  const [picked, setPicked] = useState<MoveQuality>();
  const before = yours ?? ours;
  const value = picked ?? before;

  const close = () => {
    setPicked(undefined);
    onClose();
  };
  const save = () => {
    close();
    onSave(value === ours ? undefined : value).then(
      () => showToast({ message: "Thanks for your feedback", tone: "success" }),
      (error: unknown) => {
        console.error(error);
        showToast({ message: "We couldn’t save that", tone: "error" });
      }
    );
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={QUESTION}
      body={`We called ${move} “${qualityName(ours)}”. Pick what you think fits better. This is feedback only, so your review stays the same.`}
      confirm={{
        label: "Save feedback",
        onSelect: save,
        disabled: value === before,
      }}
    >
      <LabelPicker label={QUESTION} value={value} onChange={setPicked} />
    </Dialog>
  );
}
