# The openings data

`src/lib/learn` holds what the app knows about 30 openings: 15 for White and 15
for Black. Most are the ones played most by players rated 1200 to 1600. A few,
such as the Nimzo-Indian and the Réti, are rarer there but common among
masters.

| Part           | What is in it                                                                                                       | Made by                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `lessons/`     | The goal, key squares, setup, main line, plan and the other side's plan                                             | Hand, from trusted sources |
| `courses/`     | What the Learn Openings screens say: five reading steps, and a reason for every move of every line                  | Hand                       |
| `sources.json` | The books and articles, with author, title and link                                                                 | Hand                       |
| `lines/`       | Named variations, positions with what people play there and the engine's score, common mistakes, and test positions | Counting real games        |

Load them with `loadOpeningLesson(id)`, `loadOpeningCourse(id)` and
`loadOpeningLines(id)`. `COURSES` lists the openings that have a course, and only
those can be learnt in the app.

## Rules

- **Every idea names its source.** Ideas come from grandmasters, other titled
  authors and chess publishers, never from us or from an AI. A test fails if a
  source is missing.
- **Our own words.** The books are copyrighted. Write what an author says in
  your own words and link to the publisher's free sample. Don't copy sentences.
- **The reason beside each move** of a main line is our own short explanation.
  The source is for the line itself.
- **Moves in a course never change.** Players' progress is saved by the moves
  after `start`. Adding a branch is fine. The words may change freely.
- **The player's moves in a course** are checked with the engine: none gives away
  more than about 0.4 pawns, except 4.h4 in the King's Gambit, whose text says
  that Black is a little better. A few are up to 0.7 behind the engine's choice
  because they are the opening's own plan, and leave the player level or better.
- **The ideas at the end of a branch** (`ahead`) apply the lesson's sourced plans
  to the position on the board. The moves they name were looked up with the
  engine, against the other side's three best replies.
- `page` is the page of the linked file, not the page printed in the book.
- Lines, scores and test positions never replace an idea. They show how often
  something is played and whether it works.

## Where the numbers come from

- **Club games:** 24,911 rated rapid and classical games from November 2026 on
  Lichess, with both players rated 1200 to 1600
  ([database.lichess.org](https://database.lichess.org), CC0).
- **Masters' games:** 29,385 broadcast games from May to November 2026, with
  both players rated 2300 or more. They are from the same site, under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Only counts
  are kept.
- **Names:** [Lichess's list of openings](https://github.com/lichess-org/chess-openings)
  (CC0).
- **Scores:** Stockfish 19 lite, the one in `public/engines`, at depth 15. They
  are good enough to find a mistake, not to choose between two good moves.
- **Mistakes** give away 1.5 pawns or more. They come from 49,544 games of the
  same kind with both players rated 1000 to 1800, and were made in at least
  three of them. In the less common openings the counts are small, so show them
  with care.
- **Test positions** come from the same games as the mistakes. At depth 20, the
  best move is at least 1.2 pawns ahead of the second choice.
