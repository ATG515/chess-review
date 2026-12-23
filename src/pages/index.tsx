import Head from "next/head";
import { APP } from "@/config/app";
import type { AppPage } from "@/screens/frame";
import { LandingPage, startLanding } from "@/screens/landing";

const TITLE = `${APP.name}: see where your games slip away`;

const Page: AppPage = () => (
  <>
    <Head>
      <title>{TITLE}</title>
      <meta property="og:title" content={TITLE} />
      <script dangerouslySetInnerHTML={{ __html: startLanding }} />
    </Head>
    <LandingPage />
  </>
);
Page.frame = false;
export default Page;
