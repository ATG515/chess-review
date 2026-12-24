import { routes } from "@/config/routes";
import { Button, OpeningBoards, ScreenTitle } from "@/ui";

/** Says that this screen is coming, until it is built. */
export function OpeningsScreen() {
  return (
    <div className="-mx-page-margin flex flex-col items-center gap-24 overflow-hidden pt-128 tablet:gap-20 tablet:pt-96">
      <OpeningBoards />
      <div className="relative">
        <ScreenTitle
          first="Openings are"
          second="on the way."
          size="large"
          align="center"
        />
      </div>
      <div className="relative">
        <Button label="Go to Review games" variant="ink" href={routes.games} />
      </div>
    </div>
  );
}
