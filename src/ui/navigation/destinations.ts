import { routes } from "@/config/routes";
import type { IconName } from "../icon/Icon";

export type Destination = "home" | "games" | "openings" | "endgames" | "play";

/** The app's five places, in their fixed order. */
export const DESTINATIONS: {
  id: Destination;
  label: string;
  /** On the phone tab bar, where "Review games" doesn't fit. */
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
    label: "Review games",
    shortLabel: "Review",
    icon: "swords",
    href: routes.games,
  },
  {
    id: "openings",
    label: "Learn Openings",
    shortLabel: "Openings",
    icon: "book",
    href: routes.openings,
  },
  {
    id: "endgames",
    label: "Practice Endgames",
    shortLabel: "Endgames",
    icon: "crown",
    href: routes.endgames,
  },
  {
    id: "play",
    label: "Play the computer",
    shortLabel: "Play",
    icon: "engine",
    href: routes.play,
  },
];
