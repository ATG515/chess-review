# Chess Review

Read `docs/STRUCTURE.md` first: folders, shared shapes, who owns what, and the
rules every change follows.

- Checks: `npm run format:check`, `npm run lint`, `npm run typecheck`,
  `npm test`, `npm run build`
- Design values: change `src/ui/tokens/tokens.json`, then `npm run tokens`

## Words

- In Learn Openings, a line is **seen** once the player has gone through all its
  branches on the board, and **learnt** only once they have passed them all in
  practice. Use the two words this way on every screen. The details are in `docs/STRUCTURE.md`.

## Working in parallel

- One branch per thread. Stay in your own part's folders, make small commits and
  bring in `main` often with `git rebase origin/main`.
- If `package-lock.json` conflicts, take the one from `main` and run
  `npm install` again.
- The owner has agreed that finished work is merged without waiting for them,
  once GitHub's checks pass. The project takes no contributions from others.
- Only in ATG515/chess-review: nothing is ever pushed, opened or posted on the
  original Chesskit repository.
- This repository is meant to be public. Leave private details out of code,
  commit messages and pull requests.
