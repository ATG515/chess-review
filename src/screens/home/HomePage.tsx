import { useRouter } from "next/router";
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { ChessAccount, PlayerProfile } from "@/core";
import { routes } from "@/config/routes";
import { useSavedGames } from "../saved-games";
import type { Checks } from "./checks";
import { describeHome } from "./describeHome";
import { HomePlaceholder } from "./HomePlaceholder";
import { HomeScreen } from "./HomeScreen";

type Player = ChessAccount & { profile?: PlayerProfile };

export interface HomePageProps {
  checks: Checks;
  /** The chess account Home is about, or undefined when none is linked. */
  getAccount: () => Promise<Player | undefined>;
  notice?: ReactNode;
}

/** Home with the player's own games. Sends new players to sign in. */
export function HomePage({ checks, getAccount, notice }: HomePageProps) {
  const { replace } = useRouter();
  const [player, setPlayer] = useState<Player>();
  const saved = useSavedGames(player);
  const state = useSyncExternalStore(
    checks.watch,
    checks.getState,
    checks.getState
  );

  useEffect(() => {
    let isGone = false;
    void getAccount().then((found) => {
      if (isGone) return;
      if (found) setPlayer(found);
      else void replace(routes.login);
    });
    return () => {
      isGone = true;
    };
  }, [getAccount, replace]);

  useEffect(() => {
    if (player) void checks.start(player);
  }, [checks, player]);

  if (!player || !saved) return <HomePlaceholder />;
  const view = describeHome({
    ...player,
    profileRatings: player.profile?.ratings,
    ...saved,
    checks: state,
    now: new Date(),
  });
  return (
    <HomeScreen
      view={view}
      notice={notice}
      onRetry={() => void checks.start(player)}
    />
  );
}
