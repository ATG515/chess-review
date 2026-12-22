import { Dialog as Base } from "@base-ui/react/dialog";
import { Button } from "../button/Button";
import { Headline } from "../headline/Headline";

export interface SaveProgressDialogProps {
  open: boolean;
  /** True from the press until the page leaves for Google. */
  loading?: boolean;
  onContinue: () => void;
  onClose: () => void;
}

/** Asked once, while the first games are read. It stays low so the dots show. */
export function SaveProgressDialog({
  open,
  loading,
  onContinue,
  onClose,
}: SaveProgressDialogProps) {
  return (
    <Base.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-10 bg-overlay fade" />
        <Base.Viewport className="fixed inset-0 z-10 flex items-end justify-center overflow-y-auto p-12 tablet:pb-128">
          <Base.Popup className="flex w-full max-w-popup flex-col gap-24 rounded-2xl bg-surface p-24 shadow-elevation-3 outline-none rise">
            <Base.Title render={<div />}>
              <Headline
                size="popup"
                first="Keep your progress"
                second="on every device."
              />
            </Base.Title>
            <div className="flex flex-col gap-8">
              <Button
                variant="primary"
                size="large"
                label="Continue with Google"
                fullWidth
                loading={loading}
                onClick={onContinue}
              />
              <Button
                variant="ghost"
                label="Not now"
                fullWidth
                onClick={onClose}
              />
            </div>
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}
