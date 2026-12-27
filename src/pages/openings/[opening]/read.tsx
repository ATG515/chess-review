import type { AppPage } from "@/screens/frame";
import { ReadScreen } from "@/screens/openings";

const ReadOpening: AppPage = () => <ReadScreen />;
ReadOpening.frame = {
  title: "Learn Openings",
  active: "openings",
  board: true,
  tabBar: false,
};
export default ReadOpening;
