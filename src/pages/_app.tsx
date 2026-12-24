import "@/ui/styles.css";
import type { AppProps } from "next/app";
import { type AppPage, Frame } from "@/screens/frame";
import { WatchChecks } from "@/screens/game-checks/WatchChecks";
import { SignIn } from "@/screens/save-progress";
import { CountVisits } from "@/screens/visits";
import { ToastProvider, TooltipProvider, useFocusRings } from "@/ui";

type Props = AppProps & { Component: Partial<Pick<AppPage, "frame">> };

export default function MyApp({ Component, pageProps }: Props) {
  useFocusRings();
  return (
    <TooltipProvider>
      <ToastProvider>
        <SignIn />
        <CountVisits />
        <WatchChecks />
        <Frame frame={Component.frame}>
          <Component {...pageProps} />
        </Frame>
      </ToastProvider>
    </TooltipProvider>
  );
}
