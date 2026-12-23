import type { AppPage } from "@/screens/frame";
import { PracticePage } from "@/screens/practice";

const Practice: AppPage = () => <PracticePage />;
Practice.frame = {
  title: "Practise",
  active: "home",
  board: true,
  tabBar: false,
};
export default Practice;
