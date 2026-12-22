import type { AppPage } from "@/screens/frame";
import { PracticePage } from "@/screens/practice";

const Practice: AppPage = () => <PracticePage />;
Practice.frame = {
  title: "Practise",
  active: "home",
  collapsed: true,
  tabBar: false,
};
export default Practice;
