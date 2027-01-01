import type { Box } from '../engine/types';

interface Size {
  width: number;
  height: number;
}

/** Space kept free around the cats. The bottom holds the title and the dock. */
const MARGIN = { side: 20, top: 36, bottom: 240 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Smallest box that holds all the others. */
export function around(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/** Fills the screen with the image, cropping the edges. Suits a live camera, which must not move. */
export function fill(image: Size, screen: Size): Box {
  const scale = Math.max(screen.width / image.width, screen.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return { x: (screen.width - width) / 2, y: (screen.height - height) / 2, width, height };
}

/**
 * Shows the whole image, then fills the screen with the cats once they are found.
 * Tall cats are cropped at the bottom, never at the head.
 */
export function zoomOn(cats: Box | null, image: Size, screen: Size): Box {
  const whole = Math.min(screen.width / image.width, screen.height / image.height);
  const full = Math.max(screen.width / image.width, screen.height / image.height);
  const freeHeight = screen.height - MARGIN.top - MARGIN.bottom;
  const scale = cats ? clamp((screen.width - MARGIN.side * 2) / cats.width, whole, full) : whole;
  const width = image.width * scale;
  const height = image.height * scale;
  const { x, y, width: catsWidth, height: catsHeight } = cats ?? { x: 0, y: 0, ...image };

  const left = screen.width / 2 - (x + catsWidth / 2) * scale;
  const top = MARGIN.top + Math.max(0, (freeHeight - catsHeight * scale) / 2) - y * scale;
  return {
    // No gap when the image is larger than the screen, centred when it is smaller.
    x: width > screen.width ? clamp(left, screen.width - width, 0) : (screen.width - width) / 2,
    y: height > screen.height ? clamp(top, screen.height - height, 0) : (screen.height - height) / 2,
    width,
    height,
  };
}

/** Where to frame a cat on screen: the part of it that the title and the dock leave visible. */
export function frameOnScreen(cat: Box, image: Size, placed: Box, screen: Size): Box {
  const scale = placed.width / image.width;
  const left = Math.max(MARGIN.side, placed.x + cat.x * scale);
  const top = Math.max(MARGIN.side, placed.y + cat.y * scale);
  const right = Math.min(screen.width - MARGIN.side, placed.x + (cat.x + cat.width) * scale);
  const bottom = placed.y + (cat.y + cat.height) * scale;
  const lowest = screen.height - MARGIN.bottom;
  // A cat at the very bottom keeps its full frame, or nothing would be left of it.
  const isLow = lowest - top < (bottom - top) / 3;
  return { x: left, y: top, width: right - left, height: (isLow ? bottom : Math.min(lowest, bottom)) - top };
}
