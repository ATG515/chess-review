import type { AppPage } from "@/screens/frame";
import { MyGamesPage } from "@/screens/my-games";

const GamesPage: AppPage = () => <MyGamesPage />;
GamesPage.frame = { title: "Review games", active: "games" };
export default GamesPage;
