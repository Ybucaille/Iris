import type { Box, Detection } from './types';

/** D-FINE was trained at 640. 512 is faster and frames cats nearly as well (see docs/WEB_DEMO.md). */
export const DETECTOR_SIZE = 512;
const CLASS_COUNT = 80; // COCO
const CAT_CLASS = 15;
const MIN_SCORE = 0.25;
const MAX_OVERLAP = 0.6;

export function toDetectorInput(rgba: Uint8ClampedArray): Float32Array {
  const pixels = rgba.length / 4;
  const input = new Float32Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    for (let channel = 0; channel < 3; channel++) input[i + pixels * channel] = rgba[i * 4 + channel]! / 255;
  }
  return input;
}

/** Share of the smaller box covered by the other one: a cat's head lies entirely inside its full body. */
export function overlap(a: Box, b: Box): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return 0;
  return (width * height) / Math.min(a.width * a.height, b.width * b.height);
}

/** Score of the cat class, or 0 when another class (often a dog) fits better. */
function catScore(logits: Float32Array): number {
  const cat = logits[CAT_CLASS]!;
  return logits.some((logit) => logit > cat) ? 0 : 1 / (1 + Math.exp(-cat));
}

/**
 * Turns the model output into cat boxes, best score first.
 * `boxes` holds center x, center y, width and height, as fractions of the image.
 */
export function decodeCats(logits: Float32Array, boxes: Float32Array, imageWidth: number, imageHeight: number): Detection[] {
  const candidates: Detection[] = [];
  for (let i = 0; i < boxes.length / 4; i++) {
    const score = catScore(logits.subarray(i * CLASS_COUNT, (i + 1) * CLASS_COUNT));
    if (score < MIN_SCORE) continue;
    const [centerX, centerY, width, height] = boxes.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
    const left = Math.max(0, centerX - width / 2);
    const top = Math.max(0, centerY - height / 2);
    const right = Math.min(1, centerX + width / 2);
    const bottom = Math.min(1, centerY + height / 2);
    candidates.push({
      score,
      box: {
        x: left * imageWidth,
        y: top * imageHeight,
        width: (right - left) * imageWidth,
        height: (bottom - top) * imageHeight,
      },
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const candidate of candidates) {
    if (kept.every((other) => overlap(other.box, candidate.box) < MAX_OVERLAP)) kept.push(candidate);
  }
  return kept;
}
