import { routes } from "@/config/routes";
import type { IconName } from "../icon/Icon";

export type Destination = "home" | "games" | "openings" | "play";

/** The app's four places, in their fixed order. */
export const DESTINATIONS: {
  id: Destination;
  label: string;
  shortLabel: string;
  icon: IconName;
  href: string;
}[] = [
  {
    id: "home",
    label: "Home",
    shortLabel: "Home",
    icon: "home",
    href: routes.home,
  },
  {
    id: "games",
    label: "My games",
    shortLabel: "My games",
    icon: "swords",
    href: routes.games,
  },
  {
    id: "openings",
    label: "Openings",
    shortLabel: "Openings",
    icon: "book",
    href: routes.openings,
  },
  {
    id: "play",
    label: "Play the computer",
    shortLabel: "Play",
    icon: "engine",
    href: routes.play,
  },
];
