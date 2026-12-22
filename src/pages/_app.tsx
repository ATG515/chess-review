import "@/ui/styles.css";
import type { AppProps } from "next/app";
import { type AppPage, Frame } from "@/screens/frame";
import { SignIn } from "@/screens/save-progress";
import { ToastProvider, TooltipProvider } from "@/ui";

type Props = AppProps & { Component: Partial<Pick<AppPage, "frame">> };

export default function MyApp({ Component, pageProps }: Props) {
  return (
    <TooltipProvider>
      <ToastProvider>
        <SignIn />
        <Frame frame={Component.frame}>
          <Component {...pageProps} />
        </Frame>
      </ToastProvider>
    </TooltipProvider>
  );
}
