/** The side of one dot, in CSS pixels. */
export const DOT = 3;

const SIDE = 16;

/** The 16 by 16 Bayer pattern: when each dot of a block lights up, 0 to 1. */
const PATTERN = (() => {
  let rows = [[0]];
  while (rows.length < SIDE) {
    const grow = (add: number) =>
      rows.map((row) => row.map((value) => value * 4 + add));
    const [a, b, c, d] = [grow(0), grow(2), grow(3), grow(1)];
    rows = [
      ...a.map((row, y) => [...row, ...b[y]]),
      ...c.map((row, y) => [...row, ...d[y]]),
    ];
  }
  return Float32Array.from(rows.flat(), (value) => value / SIDE ** 2);
})();

/** Each colour as steps of three: off, half and full. Values from Figma. */
const STEPS = Float32Array.from({ length: 256 }, (_, value) => {
  const softened = ((value / 255) * 0.96 - 0.5) * 0.86 + 0.5;
  return softened * 2;
});

/** Rows drawn past the picture, for a scroll that runs ahead of the drawing. */
const SPARE = 40;

/**
 * Draws a picture as coloured dots on `target`, which stands for the window,
 * one pixel per dot. `top` is where the picture starts, in dots. The pattern
 * belongs to the window and not to the picture: dots that move with the page
 * swap colours on every frame, and that looks like blinking.
 *
 * `progress` runs from 0, all black, to 1, and lights the picture from the
 * bottom up. Returns the rows it drew.
 */
export function dither(
  source: ImageData,
  target: ImageData,
  { top = 0, progress = 1 } = {}
) {
  const { width, height } = source;
  const from = Math.max(0, Math.floor(top) - SPARE);
  const to = Math.min(target.height, Math.ceil(top + height) + SPARE);
  for (let y = from; y < to; y++) {
    const row = Math.min(height - 1, Math.max(0, y - top));
    const upper = Math.floor(row);
    const mix = row - upper;
    const above = upper * width * 4;
    const below = Math.min(height - 1, upper + 1) * width * 4;
    const wait = 0.8 * (1 - row / height);
    const light = Math.min(1, Math.max(0, progress * 1.8 - wait));
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const threshold = PATTERN[(y % SIDE) * SIDE + (x % SIDE)] + 1 / 512;
      for (let color = 0; color < 3; color++) {
        const offset = x * 4 + color;
        const value =
          STEPS[source.data[above + offset]] * (1 - mix) +
          STEPS[source.data[below + offset]] * mix;
        target.data[at + color] = Math.floor(value * light + threshold) * 127.5;
      }
      target.data[at + 3] = 255;
    }
  }
  return { from, to: Math.max(from, to) };
}

/** The part of a picture that fills a box, with `focus` near the middle. */
export function coverCrop(
  picture: { width: number; height: number },
  box: { width: number; height: number },
  focus: number
) {
  const scale = Math.max(
    box.width / picture.width,
    box.height / picture.height
  );
  const width = box.width / scale;
  const height = box.height / scale;
  const x = Math.min(
    picture.width - width,
    Math.max(0, picture.width * focus - width / 2)
  );
  return { x, y: (picture.height - height) / 2, width, height };
}
