import type { AppPage } from "@/screens/frame";
import { SettingsScreen } from "@/screens/settings";

const SettingsPage: AppPage = () => <SettingsScreen />;
SettingsPage.frame = { title: "Settings" };
export default SettingsPage;
