# The endgames data

`src/lib/endgames` holds what the app knows about 77 endgames in 7 types. The
player learns each one with explanations, or is tested on it against the
computer.

| Part           | What is in it                                                                              |
| -------------- | ------------------------------------------------------------------------------------------ |
| `list.ts`      | The types and a summary of each position, enough to show the lists                         |
| `positions/`   | One file per type: the idea, steps, a model line, and what to say about good and bad moves |
| `sources.json` | The books and articles, with author, title and link                                        |

Load a type with `loadEndgames(type)`. The list itself is `ENDGAME_TYPES`.

## Rules

- **An `id` never changes.** Players' progress is saved by it.
- **The player always moves first**, so their side is the one to move in `fen`.
- **56 positions are won and 21 are to be held.** Saving a game is half of what
  endgame theory is about, so a few famous draws are included. `goal` tells them
  apart.
- **Every method names its source.** The position, line and words are our own,
  apart from a few famous positions. Don't copy sentences from a book. The free
  sample of "100 Endgames You Must Know" is in German.
- **Notes are found by the board**, not by the move number. What they say has to
  make sense on its own.
- **Every good move keeps the goal and every mistake gives it away.** Run
  `node --experimental-strip-types scripts/check-endgames.ts` after a change. It
  asks chessdb.cn for the exact result.
- A move without a note is explained by the app, not by this data.

## How strong the computer is

| Test                                                                | Opponent             |
| ------------------------------------------------------------------- | -------------------- |
| A win in 16 moves or fewer, or a draw to hold for 20 moves or fewer | `unbeatable`, 3190   |
| A longer one, or any position of difficulty 3                       | `expert`, about 2000 |

A short win should work against anyone, so the computer plays its best. In a
long or difficult one the weaker level sometimes gives a slip back. The cut at 16
is a judgement. The levels are those of `src/lib/play`, see
[PLAY_LEVELS.md](PLAY_LEVELS.md).

## Where the numbers come from

- **Up to 7 pieces:** exact tables, from chessdb.cn. All 1,000 such moves in the
  data were right in December 2026.
- **More than 7 pieces:** Stockfish 16, about a second a move. A move keeps a win
  when the score stays above 1.8 pawns. That covers the other 201 moves. They are
  good evidence, not proof.
- **`movesToGoal`** counts the player's moves in the model line. A faster way may
  exist.
