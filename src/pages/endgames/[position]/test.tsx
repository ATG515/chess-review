import type { AppPage } from "@/screens/frame";
import { TestScreen } from "@/screens/endgames";

const TestEndgame: AppPage = () => <TestScreen />;
TestEndgame.frame = {
  title: "Practice Endgames",
  active: "endgames",
  board: true,
  tabBar: false,
};
export default TestEndgame;
