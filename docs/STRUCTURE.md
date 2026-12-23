# How the code is organised

Read this before adding a file. It says where code goes, which shapes are
shared, and who looks after each part while several people or threads build at
the same time.

## Folders

| Folder                                                                   | What is in it                                                                                         | Looked after by        |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ---------------------- |
| `src/core`                                                               | The shared shapes: `GameRecord`, `GameAnalysis`, `GameStore`. No behaviour, no React.                 | Main build             |
| `src/lib/engine`                                                         | Stockfish, the fixed analysis settings, move classification, `analyseGame()`                          | Main build             |
| `src/ui`                                                                 | The design system: values, icons, motion, components, each with its rules                             | Main build             |
| `src/screens`                                                            | One folder per screen, put together from `src/ui`                                                     | Main build             |
| `src/pages`                                                              | Addresses only. Each page is a few lines that show a screen. `api/` holds server routes               | Main build             |
| `src/lib/games`                                                          | Downloading games from Chess.com and Lichess and turning them into `GameRecord`s                      | Game loading and stats |
| `src/lib/stats`                                                          | The numbers on Home and My games                                                                      | Game loading and stats |
| `src/lib/progress`                                                       | `GameStore` in the browser and in the account, sign-in, saved progress, deletion                      | Accounts               |
| `supabase`                                                               | Database changes, as numbered SQL files, and their tests                                              | Accounts               |
| `src/lib/explain`                                                        | Sentences about moves, and the AI's wording                                                           | Move explanations      |
| `src/lib/play`                                                           | Playing the computer: levels, the game in progress, resigning, resuming                               | Playing the computer   |
| `src/sections`, `src/components`, `src/hooks`, single files in `src/lib` | Old Chesskit code. Read it and copy from it, but don't build on it: it is deleted as new screens land | Nobody                 |

Server routes belong to the part that needs them: `src/pages/api/auth/*` to
accounts, `src/pages/api/explain` to move explanations.

## Rules between folders

- Everything may use `src/core`. Only `src/screens` and `src/pages` may join
  parts together.
- `games`, `progress`, `explain` and `play` don't import from each other, from
  `ui` or from `screens`. If two parts need the same thing, it goes in
  `src/core`.
- Each part has an `index.ts` that exports what screens may use. Nothing
  outside the part imports deeper than that.
- Logic is plain TypeScript. React hooks, if a part offers any, live in that
  part's `react.ts`, so the logic can be tested without a page. What a part
  offers to server routes lives in its `server.ts`.
- `src/ui` components take plain values and callbacks. They never download,
  store or analyse anything.

## Shared shapes

They are in `src/core`, with a comment on every field that needs one.

- **`GameRecord`** is a game from anywhere: Chess.com, Lichess, the computer or
  a pasted PGN. Its `id` is the source and the site's own id, such as
  `chesscom:188513616022`. Use `countsInStatistics()` to leave out games
  against the computer.
- **`GameAnalysis`** is the engine's reading of a game. Scores (`cp`, `mate`,
  `whiteWinChance`) are always from White's side. On a move, `winChanceBefore`
  and `winChanceAfter` are the mover's own. Each line keeps all its moves.
  `positions[0]` is the starting board and `positions[ply]` is the board after
  that ply.
- **`GameStore`** is where games and analysis are kept. `src/lib/progress`
  provides it, in the browser and in the account. Anything that makes a game,
  a download or a game against the computer, is saved with `saveGames()`.

`src/types/eval.ts` holds the engine's older internal shape. New code takes a
`GameAnalysis`, which `analyseGame()` returns. Both are plain JSON.

Need a field that isn't there? Add it to `src/core` as an optional field in
your own branch and say so in the commit message. Don't rename or remove one.

## Pages and frames

- Addresses come from `src/config/routes.ts`.
- `/` is the landing page and Home is `/home`. People with a chess account in
  the app go from `/` straight to Home. Open `/?welcome` to see the landing page
  anyway.
- A page is typed `AppPage` (from `@/screens/frame`) and says which frame it
  wants: `Page.frame = { title: "My games", active: "games" }`. Add
  `collapsed: true` when it has a board. `Page.frame = false` fills the window.
- The old Chesskit pages live at `/classic` until the new ones replace them.

## Keeping it smooth

Smooth movement is a requirement of this app, not a finish.

- **No heavy work on the page.** Anything that can take longer than 8 ms goes
  in a web worker or is split into small pieces: engine analysis, reading many
  PGNs, statistics over a month of games. The engine already runs in workers.
  On a slow phone, 8 ms is about 2 ms on a laptop.
- Leave one processor core free for the page when choosing how many workers to
  start.
- Send progress at most 10 times a second.
- Animate `transform` and `opacity` only. Times come from the motion values in
  `src/ui/tokens`, never from a number typed into a component.
- With the reduced motion setting on, things change at once.

## Rules that protect the project

- Free for players. No paid service without asking Ayush.
- Keys never go in the code, the repository or a chat. They are set in Vercel.
- If Chess.com refuses a download, show the message. Don't retry or go around.
- Keep Chesskit's licence and credit. New libraries need a licence that works
  with AGPL-3.0.
- The app's name and contact come from `src/config/app.ts`.
- Never mix analysis presets or versions in one statistic.
- Text for players is plain English, in sentence case, with no exclamation
  marks.

## The design system

- See it with `npm run catalogue`, or at `/catalogue` on any Vercel link.
- A component has its own folder in `src/ui` with four things: the component,
  its stories (every state), its rules (`.mdx`, nine headings) and, when it
  does something, a test inside its stories (`play`).
- Components have no `className`. A screen that needs a different look asks for
  a new variant here.
- Classes come from the design values. The number in a spacing class is pixels:
  `p-16` is 16 px. Text uses one class, such as `type-body-m`.
- `npm run test:components` opens every story in a browser and checks it,
  including for accessibility. Set `CHROMIUM_PATH` to use an installed Chromium.

## Working at the same time

- One branch per thread, named after the part: `games`, `accounts`,
  `explanations`, `play`. Stay in your own folders.
- Small commits. Bring in `main` often with `git rebase origin/main`.
- Adding a library: `npm install <name>`. If `package-lock.json` conflicts,
  take the one from `main` and run `npm install` again.
- Before pushing: `npm run format:check && npm run lint && npm run typecheck &&
npm test && npm run build`. GitHub runs the same checks.
- Tests sit beside the code as `*.test.ts`. Tests never contact Chess.com,
  Lichess, Supabase or an AI service.

## Merging

Ayush has agreed that finished work is merged without waiting for them, once
GitHub's checks pass. Only in ATG515/chess-review: nothing is ever pushed,
opened or posted on the original Chesskit repository.
