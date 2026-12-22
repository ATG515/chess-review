# How strong the computer's levels are

Read this before changing a number in `src/lib/play/levels.ts` or
`src/lib/play/weakPlay.ts`.

All six levels are the same Stockfish 19 lite that analyses games. They differ
in how much of its strength they use.

| Level      | Rating shown | How it is made                                               |
| ---------- | ------------ | ------------------------------------------------------------ |
| Beginner   | 600          | Stockfish scores every move, `weakPlay.ts` picks one         |
| Casual     | 800          | The same, with fewer slips                                   |
| Even match | 1040         | Stockfish's strength setting at 1400                         |
| Tough      | 1320         | Stockfish's strength setting at 1600                         |
| Expert     | 2000         | Stockfish's strength setting at 2000                         |
| Unbeatable | 3190         | Full strength, for 1.5 seconds or a million positions a move |

The rating shown is meant to be a Chess.com rapid rating. Stockfish's setting
uses another scale, so the two numbers differ on purpose.

## How they were set

In December 2026 we took 5,527 positions from about 700 rated rapid games on
Chess.com, where both players were within 60 points of 600, 800, 1040, 1320,
1600 or 2000. Stockfish scored every legal move in each. That gives the average
chance of winning, in points out of 100, that people at each rating lose per
move. Then the computer chose a move in the same positions.

Average loss per move in the same positions, from about 420 to 520 positions a
row. Lower is stronger.

| Players rated | People | Setting 1320 | 1500 | 1700 | 2000 |
| ------------- | ------ | ------------ | ---- | ---- | ---- |
| 1040          | 5.06   | 5.20         | 4.52 | 3.76 | 2.53 |
| 1320          | 3.52   | 5.29         | 4.14 | 3.75 | 2.70 |
| 1600          | 4.69   | 5.92         | 5.08 | 3.21 | 2.75 |
| 2000          | 2.89   | 5.38         | 4.37 | 3.78 | 2.63 |

So Stockfish's 1320 plays more like someone rated 1040 on Chess.com. With the
setting at 1320, "Tough" would have been no harder than "Even match".

The two easiest levels were fitted to the moves people really chose. At 600
people lose 6.1 points a move and the fitted choice loses 5.7. At 800 it is 4.6
and 5.3. The average for people has an error of about 0.4 either way.

## Do the levels come in the right order?

They played each other, starting after the first three moves of real games.

| Match                     | Games | Stronger level's score | Expected from the ratings |
| ------------------------- | ----- | ---------------------- | ------------------------- |
| Casual against Beginner   | 108   | 63%                    | 76%                       |
| Even match against Casual | 40    | 88%                    | 80%                       |
| Tough against Even match  | 60    | 84%                    | 83%                       |
| Expert against Tough      | 60    | 80%                    | 98%                       |
| Unbeatable against Expert | 6     | 100%                   | 100%                      |

## What isn't known

- **Nobody has played these levels yet.** Making mistakes of the same size as
  people isn't the same as winning as often as they do. Results of real games
  are the only proof, and should be used to adjust the numbers.
- **Beginner and Casual are closer together than 200 points**, more like 100.
- **Expert may be weaker than 2000.** Its moves match people rated 2000, but it
  beat Tough less often than a 2000 should.
- **3190 is a label.** It is the top of Stockfish's own scale. We have nothing
  that strong to compare with, and a slow phone gets less done in 1.5 seconds.
