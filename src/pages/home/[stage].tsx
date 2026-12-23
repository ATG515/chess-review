import type { AppPage } from "@/screens/frame";
import { StagePage } from "@/screens/stage";

const Stage: AppPage = () => <StagePage />;
Stage.frame = { title: "Home", active: "home" };
export default Stage;
