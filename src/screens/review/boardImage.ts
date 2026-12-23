import type { Side } from "@/core";
import { boardPicture } from "@/ui";

const SIZE = 1200;

/** Puts a picture of the board on the clipboard. */
export async function copyBoardImage(fen: string, orientation: Side) {
  const image = boardPicture(fen, orientation, SIZE);
  // Given as a promise, because Safari only allows copying during the press.
  await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
}
