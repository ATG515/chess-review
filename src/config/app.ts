/**
 * The app's name, contact and source link.
 * The name may still change, so every screen must read it from here.
 * It also appears in public/site.webmanifest and in the files in public/brand.
 */
export const APP = {
  name: "Chess Review",
  description: "Review your chess games and see what to practise next.",
  /** Link previews need the whole address of their picture. */
  url: "https://chess-review-home.vercel.app",
  contactEmail: "chessreview.contact@gmail.com",
  sourceUrl: "https://github.com/ATG515/chess-review",
  basedOn: {
    name: "Chesskit",
    url: "https://github.com/GuillaumeSD/Chesskit",
  },
} as const;
