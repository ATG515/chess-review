import { relabel } from "@/lib/engine/relabel";
import type { MeasureReply, MeasureRequest } from "./measureGames";
import { measureGame } from "./measureGame";

// Runs away from the page: replaying a game can take longer than one frame.
self.onmessage = ({ data }: MessageEvent<MeasureRequest>) => {
  const reply: MeasureReply = {
    key: data.key,
    measures: measureGame(data.game, relabel(data.game, data.analysis)),
  };
  self.postMessage(reply);
};
