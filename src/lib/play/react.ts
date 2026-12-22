import { useEffect, useState, useSyncExternalStore } from "react";
import { PlaySession, PlaySessionOptions, PlayState } from "./session";
import { ComputerPlayer } from "./computerPlayer";
import { createBrowserStorage } from "./storage";

type Options = Omit<PlaySessionOptions, "computer" | "storage">;

/**
 * The games of one screen. The options are read once, when the screen opens.
 * The engine starts with the first game and stops when the screen closes. A
 * game that isn't over is kept, and can be resumed.
 */
export const usePlaySession = (
  options: Options
): { state: PlayState; session: PlaySession } => {
  const [session] = useState(
    () =>
      new PlaySession({
        ...options,
        computer: new ComputerPlayer(),
        storage: createBrowserStorage(),
      })
  );

  const state = useSyncExternalStore(
    session.subscribe,
    session.getState,
    session.getState
  );

  useEffect(() => {
    session.open();
    return () => session.close();
  }, [session]);

  return { state, session };
};
