import { APP } from "@/config/app";
import Head from "next/head";

export const PageTitle = ({ title }: { title: string }) => {
  const fullTitle = `${title} | ${APP.name}`;

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta key="og:title" property="og:title" content={fullTitle} />
    </Head>
  );
};
