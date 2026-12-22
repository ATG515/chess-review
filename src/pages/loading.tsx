import type { AppPage } from "@/screens/frame";
import { LoadingScreen } from "@/screens/loading";

const LoadingPage: AppPage = () => <LoadingScreen />;
LoadingPage.frame = false;
export default LoadingPage;
