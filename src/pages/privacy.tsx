import Head from "next/head";
import { APP } from "@/config/app";
import type { AppPage } from "@/screens/frame";
import { PrivacyScreen } from "@/screens/privacy";

const PrivacyPage: AppPage = () => (
  <>
    <Head>
      <title>{`Privacy policy · ${APP.name}`}</title>
    </Head>
    <PrivacyScreen />
  </>
);
PrivacyPage.frame = false;
export default PrivacyPage;
