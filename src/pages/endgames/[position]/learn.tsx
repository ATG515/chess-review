import type { AppPage } from "@/screens/frame";
import { LearnScreen } from "@/screens/endgames";

const LearnEndgame: AppPage = () => <LearnScreen />;
LearnEndgame.frame = {
  title: "Practice Endgames",
  active: "endgames",
  board: true,
  tabBar: false,
};
export default LearnEndgame;
