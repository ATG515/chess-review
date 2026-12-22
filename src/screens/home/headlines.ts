import type { HeadlinePattern } from "@/lib/stats";

export interface HeadlineWords {
  title: string;
  accent: string;
}

/** Approved by Ayush on 22 December 2026. `src/lib/stats` picks the pattern. */
export const HEADLINES: Record<HeadlinePattern, HeadlineWords> = {
  clock: {
    title: "Your clock runs out first.",
    accent: "Play a little faster.",
  },
  slips: { title: "You get winning positions.", accent: "Now keep them." },
  opening: {
    title: "You start on the back foot.",
    accent: "Fix the opening first.",
  },
  endgame: {
    title: "Your endgames cost you most.",
    accent: "Practise finishing.",
  },
  comebacks: {
    title: "You fight back from bad positions.",
    accent: "Now avoid them.",
  },
  finisher: {
    title: "When you get ahead, you win.",
    accent: "Keep it going.",
  },
  "rarely-ahead": {
    title: "You win when you get ahead.",
    accent: "Get there more often.",
  },
  neutral: {
    title: "Here is how you play.",
    accent: "Pick one thing to fix.",
  },
};
