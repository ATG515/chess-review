import { FEEDBACK_LIMITS } from "./send";

/** Sharp enough to read the text in a screenshot of a whole screen. */
const LONGEST_SIDE = 2000;
const QUALITIES = [0.85, 0.7, 0.5];

/**
 * Makes a picture small enough to send. Drawing it again also leaves out what
 * a photo says about itself, such as where it was taken. Throws if the browser
 * can't read the file as a picture.
 */
export async function shrinkScreenshot(file: Blob): Promise<Blob> {
  const picture = await createImageBitmap(file);
  try {
    const longest = Math.max(picture.width, picture.height);
    for (let side = Math.min(longest, LONGEST_SIDE); side >= 1; side /= 2) {
      const canvas = draw(picture, side / longest);
      for (const quality of QUALITIES) {
        const result = await toJpeg(canvas, quality);
        if (result.size <= FEEDBACK_LIMITS.screenshotBytes) return result;
      }
    }
    throw new Error("The picture stays too big");
  } finally {
    picture.close();
  }
}

const draw = (picture: ImageBitmap, scale: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw");
  // JPEG has no see-through parts, and they would turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas;
};

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The picture wasn't saved")),
      "image/jpeg",
      quality
    )
  );
