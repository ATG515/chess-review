# Chess Review

Review your chess games and see what to practise next. Free for players.

Chess Review is based on [Chesskit](https://github.com/GuillaumeSD/Chesskit).
The interface is being rebuilt from a new design system. Until each new screen
lands, the app still shows Chesskit's version of it.

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Check it

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

The same checks run on GitHub for every change.

## Where things are

- `src/config/app.ts`: the app's name, contact email and source link
- `src/lib/engine`: running Stockfish and turning its output into accuracy and
  move labels. `presets.ts` explains why results are repeatable.
- `src/pages` and `src/sections`: Chesskit's screens, being replaced
- `public/engines`: Stockfish 19 lite, which runs in the player's browser
- `tests`: analysis tests that run the real engine

## Licence

[AGPL-3.0](LICENCE). Some files have their own licences, listed in
[COPYING.md](COPYING.md). Anyone who can use the site must be able to get its
source code.
