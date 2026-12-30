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

`difficulty` is 1, 2 or 3, shown as Easy, Intermediate and Difficult. Each type is
listed from easy to difficult, and equally hard ones keep their order in `list.ts`.
The first one that isn't passed yet is marked as the next to practise.

## Rules

- **An `id` never changes.** Players' progress is saved by it.
- **The player always moves first**, so their side is the one to move in `fen`.
- **56 positions are won and 21 are to be held.** Saving a game is half of what
  endgame theory is about, so a few famous draws are included. `goal` tells them
  apart.
- **A win is played until checkmate**, in Learn and in a test. A model line can stop
  once only a simple mate is left, such as after a new queen. A draw to hold ends
  after `holdFor` moves, or with any draw before that.
- **Every method names its source.** The position, line and words are our own,
  apart from a few famous positions. Don't copy sentences from a book. The free
  sample of "100 Endgames You Must Know" is in German.
- **Notes are found by the board**, not by the move number. What they say has to
  make sense on its own.
- **Every good move keeps the goal and every mistake gives it away.** Run
  `node --experimental-strip-types scripts/check-endgames.ts` after a change. It
  asks chessdb.cn for the exact result.
- A move without a note is explained by the app, not by this data.

## How a move is judged

| Case                                                                    | What the player sees                     |
| ----------------------------------------------------------------------- | ---------------------------------------- |
| The board and the move have a note                                      | The note                                 |
| A win was there. The move costs 10 points or more and leaves under 62   | A mistake                                |
| A draw was there. The move costs 10 points or more and leaves under 40  | A mistake                                |
| The goal is still there, but this board came up before (only for a win) | Still winning, with a nudge to go on     |
| Anything else                                                           | A good move, with a fact about it if any |

The points are the player's chance of winning, 0 to 100, from the engine. The
limits were tried on 1,489 moves with exact results, 644 of them in the 28
positions added last. No good move was called a mistake. One mistake was missed,
a king move in "Promote to a knight". A win kept scored 63 or more, and one given
away 57 or less. The gap is narrow in rook and bishop against rook, so try new
positions of that kind before adding them. How much a winning move costs doesn't
say whether it is slow, so the app doesn't call it that.

`facts.ts` holds what can be proven from the board alone, such as the opposition
or a smaller box. In Learn the computer always plays its best. The level below is
for tests.

## How strong the computer is

| Test                                                                 | Opponent             |
| -------------------------------------------------------------------- | -------------------- |
| A line of 16 moves or fewer, or a draw to hold for 20 moves or fewer | `unbeatable`, 3190   |
| A longer one, or any position of difficulty 3                        | `expert`, about 2000 |

The mate after a line isn't counted, because the method is the hard part. A short win should work against anyone, so the computer plays its best. In a
long or difficult one the weaker level sometimes gives a slip back. The cut at 16
is a judgement. The levels are those of `src/lib/play`, see
[PLAY_LEVELS.md](PLAY_LEVELS.md).

## Where the numbers come from

- **Up to 7 pieces:** exact tables, from chessdb.cn. All 1,000 such moves in the
  data were right in December 2026.
- **More than 7 pieces:** Stockfish 16, about a second a move. A move keeps a win
  when the score stays above 1.8 pawns. That covers the other 201 moves. They are
  good evidence, not proof.
- **`movesInLine`** counts the player's moves in the model line. A faster way may
  exist, and some lines stop before checkmate.
