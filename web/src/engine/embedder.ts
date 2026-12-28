import type { Box } from './types';

export const EMBEDDER_SIZE = 224;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** Square region around the cat, so the crop is never stretched. It may overflow the image. */
export function squareAround(box: Box, margin = 0.1): Box {
  const side = Math.max(box.width, box.height) * (1 + margin * 2);
  return {
    x: box.x + box.width / 2 - side / 2,
    y: box.y + box.height / 2 - side / 2,
    width: side,
    height: side,
  };
}

export function toEmbedderInput(rgba: Uint8ClampedArray): Float32Array {
  const pixels = rgba.length / 4;
  const input = new Float32Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    for (let channel = 0; channel < 3; channel++) {
      input[i + pixels * channel] = (rgba[i * 4 + channel]! / 255 - MEAN[channel]!) / STD[channel]!;
    }
  }
  return input;
}

export function normalize(vector: Float32Array): Float32Array {
  const norm = Math.hypot(...vector) || 1;
  return vector.map((value) => value / norm);
}

/** DINOv2 returns one vector per image patch, preceded by the summary (CLS) vector we want. */
export function summaryVector(hiddenState: Float32Array, dimensions: number): Float32Array {
  return normalize(hiddenState.slice(0, dimensions));
}
