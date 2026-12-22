import type { AppPage } from "@/screens/frame";
import { OpeningsScreen } from "@/screens/openings";

const Openings: AppPage = () => <OpeningsScreen />;
Openings.frame = { title: "Openings", active: "openings" };
export default Openings;
