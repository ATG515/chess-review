import type { AppPage } from "@/screens/frame";
import { LearnScreen } from "@/screens/openings";

const LearnOpening: AppPage = () => <LearnScreen />;
LearnOpening.frame = {
  title: "Learn Openings",
  active: "openings",
  board: true,
  tabBar: false,
};
export default LearnOpening;
