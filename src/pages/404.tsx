import Head from "next/head";
import { APP } from "@/config/app";
import type { AppPage } from "@/screens/frame";
import { NotFoundScreen } from "@/screens/not-found";

const NotFoundPage: AppPage = () => (
  <>
    <Head>
      <title>{`Page not found · ${APP.name}`}</title>
    </Head>
    <NotFoundScreen />
  </>
);
NotFoundPage.frame = false;
export default NotFoundPage;
