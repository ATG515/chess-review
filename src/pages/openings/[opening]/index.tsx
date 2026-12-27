import type { AppPage } from "@/screens/frame";
import { OpeningScreen } from "@/screens/openings";

const Opening: AppPage = () => <OpeningScreen />;
Opening.frame = {
  title: "Learn Openings",
  active: "openings",
  board: true,
};
export default Opening;
