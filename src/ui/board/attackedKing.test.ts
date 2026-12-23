import { expect, it } from "vitest";
import { attackedKing } from "./attackedKing";

it.each([
  ["no check", "4k3/8/8/8/8/8/8/4K2R w - - 0 1", undefined],
  ["check", "4k2R/8/8/8/8/8/8/4K3 b - - 0 1", { square: "e8", by: "check" }],
  [
    "checkmate",
    "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3",
    { square: "e1", by: "checkmate" },
  ],
  ["stalemate", "k7/2Q5/8/8/8/8/8/4K3 b - - 0 1", undefined],
  ["a position that can't be read", "", undefined],
])("finds %s", (_, fen, king) => {
  expect(attackedKing(fen)).toEqual(king);
});
