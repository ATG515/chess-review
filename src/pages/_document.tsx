import { APP } from "@/config/app";
import { startSidebar } from "@/screens/frame";
import { Head, Html, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: startSidebar }} />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="description" content={APP.description} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={APP.name} />
        <meta property="og:description" content={APP.description} />
        <meta property="og:image" content={`${APP.url}/share.jpg`} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta
          property="og:image:alt"
          content="See where your games slip away. A pawn with the shadow of a queen."
        />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
