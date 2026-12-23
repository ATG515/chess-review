# Chess Review

Read `docs/STRUCTURE.md` first: folders, shared shapes, who owns what, and the
rules every change follows.

- Checks: `npm run format:check`, `npm run lint`, `npm run typecheck`,
  `npm test`, `npm run build`
- Design values: change `src/ui/tokens/tokens.json`, then `npm run tokens`

## Working in parallel

- One branch per thread. Stay in your own part's folders, make small commits and
  bring in `main` often with `git rebase origin/main`.
- If `package-lock.json` conflicts, take the one from `main` and run
  `npm install` again.
- The owner has agreed that finished work is merged without waiting for them,
  once GitHub's checks pass. This doesn't cover pull requests from other people.
- Only in ATG515/chess-review: nothing is ever pushed, opened or posted on the
  original Chesskit repository.
- This repository is meant to be public. Leave private details out of code,
  commit messages and pull requests.
