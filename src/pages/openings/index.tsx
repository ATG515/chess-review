import type { AppPage } from "@/screens/frame";
import { OpeningsScreen } from "@/screens/openings";

const Openings: AppPage = () => <OpeningsScreen />;
Openings.frame = {
  title: "Learn Openings",
  active: "openings",
  board: true,
};
export default Openings;
