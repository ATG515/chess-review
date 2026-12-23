import type { Side } from "@/core";
import { pieceImage } from "../piece/Piece";
import { parseFen, toXY } from "./position";

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

/** The board as a PNG, in the colours the player has chosen. */
export async function boardPicture(
  fen: string,
  orientation: Side,
  size: number
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const square = size / 8;
  const styles = getComputedStyle(document.documentElement);
  for (let i = 0; i < 64; i++) {
    const [x, y] = [i % 8, Math.floor(i / 8)];
    context.fillStyle = styles.getPropertyValue(
      (x + y) % 2 ? "--c-board-square-dark" : "--c-board-square-light"
    );
    context.fillRect(x * square, y * square, square, square);
  }
  await Promise.all(
    parseFen(fen).map(async ({ square: at, color, type }) => {
      const [x, y] = toXY(at, orientation);
      const image = await load(pieceImage(color, type));
      context.drawImage(image, x * square, y * square, square, square);
    })
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No picture"))),
      "image/png"
    )
  );
}
