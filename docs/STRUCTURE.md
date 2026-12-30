# How the code is organised

Read this before adding a file. It says where code goes, which shapes are
shared, and what each part is for.

## Folders

| Folder                                                         | What is in it                                                                                                  |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `src/core`                                                     | The shared shapes: `GameRecord`, `GameAnalysis`, `GameStore`. No behaviour, no React.                          |
| `src/lib/engine`                                               | Stockfish, the fixed analysis settings, move classification, `analyseGame()`                                   |
| `src/ui`                                                       | The design system: values, icons, motion, components, each with its rules                                      |
| `src/screens`                                                  | One folder per screen, put together from `src/ui`                                                              |
| `src/pages`                                                    | Addresses only. Each page is a few lines that show a screen. `api/` holds server routes                        |
| `src/lib/games`                                                | Downloading games from Chess.com and Lichess and turning them, and pasted ones, into `GameRecord`s             |
| `src/lib/stats`                                                | The numbers on Home and Review games                                                                           |
| `src/lib/progress`                                             | `GameStore` in the browser and in the account, sign-in, saved progress, deletion                               |
| `supabase`                                                     | Database changes, as numbered SQL files, their tests and the nightly backup                                    |
| `src/lib/explain`                                              | Sentences about moves, and the AI's wording                                                                    |
| `src/lib/feedback`                                             | Sending feedback and its screenshots                                                                           |
| `src/lib/play`                                                 | Playing the computer: levels, the game in progress, resigning, resuming                                        |
| `src/lib/learn`                                                | 30 openings to learn: ideas with their sources, courses, lines, mistakes. See [OPENINGS.md](OPENINGS.md)       |
| `src/lib/endgames`                                             | 81 endgames to practise: ideas, model lines, mistakes, and the rules of a game. See [ENDGAMES.md](ENDGAMES.md) |
| `src/lib/chess.ts`, `src/lib/math.ts`, `src/types`, `src/data` | Small parts from Chesskit that the engine uses                                                                 |

Server routes belong to the part that needs them: `src/pages/api/explain` to
`src/lib/explain`.

## Rules between folders

- Everything may use `src/core`. Only `src/screens` and `src/pages` may join
  parts together.
- `games`, `progress`, `explain`, `feedback`, `play`, `learn` and `endgames` don't
  import from each other, from `ui` or from `screens`. If two parts need the same thing, it goes in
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
- `/login?from=add` adds another chess account. With several, the setting
  `currentAccount` says which one is shown, or `all`. Screens read the `shown`
  accounts from `useCurrentAccount()`. Games are counted together, but each
  account keeps its own ratings.
- What a checked game says is kept in the browser. After a change to the code
  behind the statistics worker (`scripts/measures-version.ts`), the app shows the
  old results and measures the games again meanwhile. Only a change to the type
  `GameMeasures`, or a type inside it, makes players wait for that.
- The setting `period` says how far back the app looks: it loads, shows and
  counts only the games from then on. `useSavedGames()` leaves out the others.
- The setting `timeClass` says which kind of games Home and the pages behind it
  are about: rapid, blitz, bullet or classical. Without it, the kind played
  most. A kind is checked when the player first picks it, not before. Pass
  `useTimeClass()` to `getHomeStats()` and `getStageDetails()`.
- During a big check, statistics come from the first 100 checked games, then 200
  and so on, so they don't change with every game. Screens with statistics take
  their games from `useCountedGames()`, not `useSavedGames()`.
- `/openings` lists the openings to learn. `/openings/italian` shows how much of
  one is learnt, `/read` its ideas, `/learn` its moves on a board and `/map`
  every line. `?at=Bc5 c3` opens the last two at a position, counted from the
  opening's own moves. Without it, `/learn` starts the next line from an empty
  game, and the player makes every move. Moves that aren't in the course are judged by the engine
  on the spot. The Eval bar beside the learning board reads the scores in
  `src/lib/learn/lines`, and asks the engine only for a board that has none.
- A line of an opening is one reply of the other side. It has one or more
  branches. A branch is **seen** once the player has played it to its end on the
  board. It is **learnt** only once they pass it in practice: the whole way from
  memory, without a wrong move, a hint or a move that was shown. It then stays
  learnt. A line is seen or learnt only when all its branches are. Until then it
  is partly seen or partly learnt, and its bar is filled by the share of
  its branches. `lineStates()`,
  `isSeen()` and `isLearnt()` in `src/screens/openings` tell them apart.
- `/home/opening`, `/home/middlegame` and `/home/endgame` show one stage up
  close. `/practice?stage=middlegame&group=walked-into-tactic` practises a set
  from there. The group is the way down through the bars, such as
  `1…d5/Scandinavian`. In the opening, the filter is the side.
- `/openings/italian/practice` plays the lines a player has seen, or partly
  seen, from memory. Nothing there names a line before it ends. A sound move
  that isn't in the line is never called wrong. `linesToPractise()` and
  `pickLines()` in `src/screens/opening-practice` choose the lines.
- `/endgames` lists the endgames, and `?type=rook` opens one type.
  `/endgames/lucena` shows one position, `/learn` explains it move by move and
  `/test` is the same game without help. `?moves=c1d1.d8e7` starts Learn after
  those moves, such as just before a slip in a test. Both are an
  `EndgameSession` from `src/lib/endgames`, which gets the computer and the
  engine from the screen. Only Learn has an Eval bar.
- An endgame is **learnt** once the player has reached its goal in Learn, and
  **passed** once they have reached it in a test. A later failure doesn't undo
  it. A test that isn't over stays in the browser.
- `/home/habits/missed-chances` lists every move behind one card of "What costs
  you games", and `/practice?habit=missed-chances` practises the best of them.
- Statistics count every checked game. Anything to practise or step through is
  a short set from `pickMoments()` in `src/lib/stats`: at most 20 beside a
  stage's chart and 10 anywhere else, without the moves found before.
- A page is typed `AppPage` (from `@/screens/frame`) and says which frame it
  wants: `Page.frame = { title: "Review games", active: "games" }`. Add
  `board: true` when it has a board. The margins are
  then smaller. The sidebar is the same on every screen: players open, close and
  resize it, and the browser keeps it (`frame/sidebar.ts`). `Page.frame = false` fills the window.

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

- Free for players. No paid service without asking the owner.
- Keys never go in the code or the repository. [SETUP.md](SETUP.md) says where
  they go.
- If Chess.com refuses a download, show the message. Don't retry or go around.
- Keep Chesskit's licence and credit. New libraries need a licence that works
  with AGPL-3.0.
- The app's name and contact come from `src/config/app.ts`.
- Never mix analysis presets or versions in one statistic.
- Move names such as "brilliant" follow from the saved scores. After a change to
  the rules in `moveClassification.ts`, `relabel()` names the moves of saved
  games again, so leave `ANALYSIS_VERSIONS` alone. Raise it only when the engine
  or its effort changes.
- Tune those rules only on open data and strong engines, such as Lichess's games
  and puzzles. Chess.com doesn't allow its reviews to be used for that.
- A player's rating can move a name one step at most, such as "great" to
  "brilliant". Games without ratings are named the same as ever.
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

## Tests

- Tests sit beside the code as `*.test.ts`. Tests never contact Chess.com,
  Lichess, Supabase or an AI service.
- Database rules are tested in `supabase/tests`, on a real Postgres that runs
  inside the tests.
- Add or update a test when you change how something behaves.

Run these before opening a pull request. GitHub runs them again:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run format` fixes the formatting. If you changed a component in `src/ui`,
also run `npx playwright install chromium` once and then
`npm run test:components`.
