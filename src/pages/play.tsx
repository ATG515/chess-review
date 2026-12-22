import type { AppPage } from "@/screens/frame";
import { PlayScreen } from "@/screens/play";

const PlayPage: AppPage = () => <PlayScreen />;
PlayPage.frame = { title: "Play the computer", active: "play" };

export default PlayPage;
