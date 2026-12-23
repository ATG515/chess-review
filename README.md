<p align="center">
  <img src="public/brand/icon-lime.svg" alt="" width="72" height="72">
</p>

<h1 align="center">Chess Review</h1>

<p align="center">
  Review your chess games and see what to practise next.<br>
  Free, open source, and it runs in your browser.
</p>

<p align="center">
  <a href="https://chess-review-home.vercel.app"><b>Open the app</b></a> ·
  <a href="mailto:chessreview.contact@gmail.com">Report a problem</a>
</p>

<p align="center">
  <img src="public/landing/review.webp" alt="A reviewed game. The board marks a queen move as a blunder, and the panel says: You left your rook unguarded." width="864">
</p>

## What it does

- **Reviews your games.** Enter your Chess.com or Lichess username, no password
  needed. Stockfish checks each game on your own device.
- **Explains moves in plain words.** Every move gets a name, from brilliant to
  blunder, and a sentence on why.
- **Shows your habits.** Home tells you which part of the game costs you most,
  such as losing games you were winning.
- **Lets you practise.** Go back to your own mistakes and find the better move.
- **Plays against you.** Six levels, from beginner to full strength.
- **Keeps your progress.** It stays in your browser. Log in with Google only if
  you want it on your other devices.

## Run it on your computer

You need [Node](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/ATG515/chess-review.git
cd chess-review
npm install
npm run dev
```

Then open http://localhost:3000. No accounts or keys are needed.

Two parts are off until you set them up: Google login, and AI wording for the
biggest mistakes. [docs/SETUP.md](docs/SETUP.md) explains both.

## How it is built

[Next.js](https://nextjs.org), React and TypeScript, with
[Stockfish](https://stockfishchess.org) running in web workers,
[Supabase](https://supabase.com) for accounts, and our own design system in
[Storybook](https://storybook.js.org).

| Read this                                                | To learn                                      |
| -------------------------------------------------------- | --------------------------------------------- |
| [docs/STRUCTURE.md](docs/STRUCTURE.md)                   | Where code goes, and the rules it follows     |
| [docs/SETUP.md](docs/SETUP.md)                           | How to set up accounts, AI wording and a site |
| [docs/PLAY_LEVELS.md](docs/PLAY_LEVELS.md)               | How the computer's levels were made           |
| [src/lib/progress/README.md](src/lib/progress/README.md) | How progress is saved                         |

To browse the design system, run `npm run catalogue`.

## What you can do with the code

- **You can** read it, copy it, change your copy and share your own version. The
  open source licence below allows this and says what you must do in return.
- **You can't** change this project. It takes no contributions, and only the
  owner can open issues and pull requests here.

If something is broken in the app, write to chessreview.contact@gmail.com.

## Privacy

Games are analysed on your device. The
[privacy policy](https://chess-review-home.vercel.app/privacy) lists what is
stored and which services the app uses. To report a security problem, see
[SECURITY.md](SECURITY.md).

## Credits and licence

Chess Review is based on [Chesskit](https://github.com/GuillaumeSD/Chesskit) by
GuillaumeSD and its contributors. Thank you to them, and to the people behind
Stockfish and the chess pieces.

The code is under the [AGPL-3.0](LICENCE) licence. If you run a changed version
as a website, you must offer its source code to the people who use it. Some
files have their own licences, listed in [COPYING.md](COPYING.md).

Chess Review is not connected to Chess.com or Lichess.
