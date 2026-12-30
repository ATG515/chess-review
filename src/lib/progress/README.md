# Saved progress

Games, analysis, practice, linked chess accounts and settings. Everything is
saved in the browser first, and a signed-in player's account is kept in step
behind the scenes. Screens read and write the same way whether or not anyone is
signed in, and never wait for the network.

## Using it in a screen

```ts
import { progress } from "@/lib/progress";

await progress.start(); // Once, in the browser, when the app opens.

await progress.saveGames(games);
await progress.listGames({ account });
progress.subscribe((ids) => reload(ids)); // An empty list means reload all.
```

| Screen                              | What to call                                                                                                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is this you?                        | `saveChessAccount({ site, username, profile })`                                                                                                                                                                         |
| Save your progress                  | `signInWithGoogle(returnTo)`. The page leaves for Google and comes back to `returnTo`, such as `/home`                                                                                                                  |
| Skipping that pop-up                | `saveSetting("savePromptSkipped", true)`                                                                                                                                                                                |
| Progress saved                      | `getState().status` becomes `"saved"` after signing in                                                                                                                                                                  |
| Signing in was cancelled            | `getState().signInFailed`                                                                                                                                                                                               |
| Settings, chess accounts            | `listChessAccounts()`, `removeChessAccount(account)`, which also removes its games                                                                                                                                      |
| Settings, Google                    | `getState().account?.email`                                                                                                                                                                                             |
| Log out                             | `signOut()`. If it returns `unsaved` above 0, nothing happened: ask first, then call `signOut({ loseUnsaved: true })`                                                                                                   |
| Delete my data                      | `deleteMyData()`. If it throws, nothing was deleted                                                                                                                                                                     |
| Practice                            | `recordPractice(attempt)`, `savePractice(result)`, `listPractice()`                                                                                                                                                     |
| "Wrong label?"                      | `saveLabelCorrection(correction)`, `removeLabelCorrection(move)`, `listLabelCorrections(gameId)`                                                                                                                        |
| Learn Openings                      | `startOpening(id)`, `finishReading(id)`, `saveReachedBranch(id, moves)`, `saveSeenBranch(id, moves)`, `savePractisedBranch(id, moves, clean)`, `dueAt(opening, moves)`, `listOpenings()`, `subscribeOpenings(onChange)` |
| Practice Endgames                   | `startEndgame(id)`, `saveLearntEndgame(id)`, `saveTestedEndgame(id, passed)`, `listEndgames()`, `subscribeEndgames(onChange)`                                                                                           |
| An unfinished game, or a preference | `saveSetting(name, value)`, `getSetting(name)`, up to 2,700 characters                                                                                                                                                  |

In React, `useSyncExternalStore(progress.watchState, progress.getState,
progress.getState)` gives the current state. Hide the Google button while
`accountsAvailable` is false. It turns true once Supabase confirms that Google
sign-in is switched on.

Games, analysis and practice load again after signing in, because the page left
for Google. Save each game's analysis as soon as it is done, so only the one in
progress is repeated.

## Good to know

- Signing out clears the browser, so the next person using it sees nothing.
- If a sign-in runs out, progress stays and `status` is `"signed-out"`. The same
  player can sign in and carry on. A different player starts clean.
- Deleting also deletes the account itself, email included. Another device that
  was signed in clears itself when it next opens within about an hour. After
  that it shows as signed out, and keeps its own copy until someone signs in or
  out there.
- An account keeps its newest 1,000 games, all chess accounts together.
- `saveOlderGames()` keeps games in this browser only. The chess site can give
  them again, and room in the accounts is what runs out first. A game moves into
  the account when it is analysed, except in the background, with
  `saveOlderAnalyses()`. Another device downloads its own older games.
- Label corrections are settings named `label <game id> <ply>`. They hold the
  board and the move, so they can test the label rules without the game.
- Learn Openings is kept as settings named `opening <opening id> <part>`, and a
  branch has its moves in the name. Each is separate, so two devices can go
  through different branches of one opening and both count. A branch played to
  its end is seen, and saved as `learnt`. One passed in practice is learnt, and
  saved as `passed`. The first name is older than the difference. The moves start after
  the opening's own, so those must not change once players have used them.
- Practice Endgames is kept the same way, as `endgame <position id> <part>`, so
  the ids in `src/lib/endgames` must not change. A test that isn't over stays in
  the browser and isn't part of the progress.
- `saveNote()` is a setting that stays in this browser.
- Two devices changing the same practice result or setting: the latest wins.

## Setting it up

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are both
meant to be public: the privacy rules in the database protect the data, not the
key. Without them the app works, in one browser only.

Database changes are the numbered files in `supabase/migrations`. Never edit one
that has been applied. Add another, and test it in `supabase/tests`, which runs a
real Postgres inside the tests.
