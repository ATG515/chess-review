import type { AppPage } from "@/screens/frame";
import { OpeningPracticePage } from "@/screens/opening-practice";

const OpeningPractice: AppPage = () => <OpeningPracticePage />;
OpeningPractice.frame = {
  title: "Practice",
  active: "openings",
  board: true,
  tabBar: false,
};
export default OpeningPractice;
