import type { AppPage } from "@/screens/frame";
import { MapScreen } from "@/screens/openings";

const OpeningMap: AppPage = () => <MapScreen />;
OpeningMap.frame = {
  title: "Learn Openings",
  active: "openings",
  board: true,
};
export default OpeningMap;
