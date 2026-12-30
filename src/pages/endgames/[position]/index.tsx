import type { AppPage } from "@/screens/frame";
import { EndgameScreen } from "@/screens/endgames";

const Endgame: AppPage = () => <EndgameScreen />;
Endgame.frame = {
  title: "Practice Endgames",
  active: "endgames",
  board: true,
  tabBar: false,
};
export default Endgame;
