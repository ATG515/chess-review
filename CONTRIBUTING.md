# Contributing

Thank you for helping. Bug reports, ideas and code are all welcome. This is a
small project, so an answer can take a few days.

## Report a problem or suggest an idea

[Open an issue](https://github.com/ATG515/chess-review/issues/new/choose). For
a wrong review, include the link to the game and the move number. Report
security problems privately, as [SECURITY.md](SECURITY.md) explains.

## Change the code

1. For anything bigger than a small fix, open an issue first, so you don't
   spend time on something that won't fit.
2. Fork the repository and make a branch from `main`.
3. Follow the README to run the app, and read
   [docs/STRUCTURE.md](docs/STRUCTURE.md) before adding a file.
4. Add or update a test when you change how something behaves.
5. Run the checks below, then open a pull request that says what changed and
   why. Add a picture if it changes how something looks.

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run format` fixes the formatting. If you changed a component in `src/ui`,
also run its browser tests:

```bash
npx playwright install chromium
npm run test:components
```

GitHub runs all of these on your pull request.

## What fits

- The app stays free for players, and works without an account.
- Analysis stays on the player's device.
- Text is short, plain English that a beginner understands.
- Screens are put together from `src/ui`. Colours and sizes come from the design
  values, never from a number typed into a screen.
- Everything works with a keyboard, with a screen reader and on a phone.
- The parts in `src/sections`, `src/components` and `src/hooks` are old code
  that will be removed, so please don't build on them.
- New libraries, pictures and sounds need a licence that works with AGPL-3.0.
  List pictures, sounds and engines in [COPYING.md](COPYING.md).

You may use AI tools. Please read, understand and test what you send.

## Licence of your work

By contributing, you agree that your work is shared under the project's
[AGPL-3.0](LICENCE) licence. You keep the copyright to it.

## Be kind

Be patient and respectful, and talk about the work and not the person.
Harassment and insults aren't accepted, and may lead to comments being removed
or people being blocked. To report a problem with someone, write to
chessreview.contact@gmail.com.
