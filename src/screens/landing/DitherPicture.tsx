import { useEffect, useRef } from "react";
import { coverCrop, dither, DOT } from "./dither";

/** How long the picture takes to light up, in milliseconds. */
const LIGHT_UP = 1400;

export interface DitherPictureProps {
  src: string;
  /** What to keep in view when the sides are cut off: 0 is left, 1 is right. */
  focus: number;
  /** Load it before anything else. */
  first?: boolean;
}

/**
 * Fills its parent with a picture drawn as dots. They are drawn here and not
 * saved in the picture, because scaling dots to the window's width would leave
 * stripes across them.
 */
export function DitherPicture({ src, focus, first }: DitherPictureProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    const box = canvas?.parentElement;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!image || !canvas || !box || !context) return;

    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let progress = isStill ? 1 : 0;
    let source: ImageData | undefined;
    let target: ImageData | undefined;
    let frame = 0;

    const paint = () => {
      if (!source || !target) return;
      dither(source, target, progress);
      context.putImageData(target, 0, 0);
    };

    const measure = () => {
      if (!image.naturalWidth || !box.clientWidth) return;
      const width = Math.ceil(box.clientWidth / DOT);
      const height = Math.ceil(box.clientHeight / DOT);
      if (canvas.width !== width || canvas.height !== height || !source) {
        canvas.width = width;
        canvas.height = height;
        canvas.style.width = `${width * DOT}px`;
        canvas.style.height = `${height * DOT}px`;
        const crop = coverCrop(
          { width: image.naturalWidth, height: image.naturalHeight },
          { width, height },
          focus
        );
        context.imageSmoothingQuality = "high";
        context.drawImage(
          image,
          crop.x,
          crop.y,
          crop.width,
          crop.height,
          0,
          0,
          width,
          height
        );
        source = context.getImageData(0, 0, width, height);
        target = context.createImageData(width, height);
      }
      paint();
    };

    const lightUp = () => {
      if (progress === 1 || frame) return;
      let start: number | undefined;
      const step = (now: number) => {
        start ??= now;
        const time = Math.min(1, (now - start) / LIGHT_UP);
        progress = 1 - (1 - time) ** 3;
        paint();
        frame = time < 1 ? requestAnimationFrame(step) : 0;
      };
      frame = requestAnimationFrame(step);
    };

    const resizing = new ResizeObserver(measure);
    const arriving = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !source) return;
      arriving.disconnect();
      lightUp();
    });
    let isGone = false;
    void image
      .decode()
      .catch(() => {})
      .then(() => {
        if (isGone) return;
        measure();
        resizing.observe(box);
        arriving.observe(box);
      });

    return () => {
      isGone = true;
      cancelAnimationFrame(frame);
      resizing.disconnect();
      arriving.disconnect();
    };
  }, [src, focus]);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      {/* Read by the canvas, at one size for every screen. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        src={src}
        alt=""
        fetchPriority={first ? "high" : undefined}
        className="without-dots size-full object-cover"
      />
      <canvas ref={canvasRef} className="absolute top-0 left-0 dots" />
    </div>
  );
}
