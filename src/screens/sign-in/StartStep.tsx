import { AccountButton, Button, Headline } from "@/ui";
import type { Site } from "../sites";

export function StartStep({
  onSite,
  onGoogle,
  isLoggingIn,
}: {
  onSite: (site: Site) => void;
  /** Missing while logging in with Google isn't possible. */
  onGoogle?: () => void;
  isLoggingIn: boolean;
}) {
  return (
    <div
      aria-busy={isLoggingIn}
      inert={isLoggingIn}
      className="mt-auto flex w-full flex-col gap-20 tablet:mt-0 tablet:gap-32"
    >
      <Headline first="See how you" second="really play." on="signal" />
      <div className="flex flex-col gap-8 tablet:gap-12">
        <AccountButton account="chesscom" onClick={() => onSite("chesscom")} />
        <AccountButton account="lichess" onClick={() => onSite("lichess")} />
        {onGoogle && <AccountButton account="google" onClick={onGoogle} />}
      </div>
      {isLoggingIn ? (
        <p
          role="status"
          className="flex h-control-md items-center justify-center type-body-s text-on-signal tablet:h-control-sm tablet:justify-start"
        >
          Logging you in…
        </p>
      ) : (
        <>
          <div className="hidden items-center gap-4 tablet:flex">
            <p className="type-body-s text-on-signal">Just looking?</p>
            <Button
              variant="ghost"
              size="small"
              label="Try it with a username"
              onClick={() => onSite("chesscom")}
            />
          </div>
          <div className="tablet:hidden">
            <Button
              variant="ghost"
              label="Try it with a username"
              fullWidth
              onClick={() => onSite("chesscom")}
            />
          </div>
        </>
      )}
    </div>
  );
}
