import type { AppPage } from "@/screens/frame";
import { HomePage } from "@/screens/home";

const Page: AppPage = () => <HomePage />;
Page.frame = { title: "Home", active: "home" };
export default Page;
