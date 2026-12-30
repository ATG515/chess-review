import type { AppPage } from "@/screens/frame";
import { EndgamesScreen } from "@/screens/endgames";

const Endgames: AppPage = () => <EndgamesScreen />;
Endgames.frame = {
  title: "Practice Endgames",
  active: "endgames",
};
export default Endgames;
