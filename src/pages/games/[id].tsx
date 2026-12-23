import { useRouter } from "next/router";
import type { GameId } from "@/core";
import type { AppPage } from "@/screens/frame";
import { ReviewScreen } from "@/screens/review";

const GamePage: AppPage = () => {
  const { id } = useRouter().query;
  return (
    <ReviewScreen id={typeof id === "string" ? (id as GameId) : undefined} />
  );
};
GamePage.frame = {
  title: "Game review",
  active: "games",
  collapsed: true,
  tabBar: false,
};
export default GamePage;
