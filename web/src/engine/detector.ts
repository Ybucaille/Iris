import type { Box, Detection } from './types';

export const DETECTOR_SIZE = 416;
const STRIDES = [8, 16, 32];
const CLASS_COUNT = 80; // COCO
const VALUES_PER_ANCHOR = 5 + CLASS_COUNT; // x, y, w, h, objectness, classes
const CAT_CLASS = 15;
const MIN_SCORE = 0.35;
const MAX_OVERLAP = 0.45;

export function letterboxScale(width: number, height: number): number {
  return Math.min(DETECTOR_SIZE / width, DETECTOR_SIZE / height);
}

/** YOLOX expects raw 0-255 values, channels first, in BGR order. */
export function toDetectorInput(rgba: Uint8ClampedArray): Float32Array {
  const pixels = rgba.length / 4;
  const input = new Float32Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    input[i] = rgba[i * 4 + 2]!;
    input[i + pixels] = rgba[i * 4 + 1]!;
    input[i + pixels * 2] = rgba[i * 4]!;
  }
  return input;
}

export function overlap(a: Box, b: Box): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return 0;
  const shared = width * height;
  return shared / (a.width * a.height + b.width * b.height - shared);
}

function clampBox(left: number, top: number, right: number, bottom: number, width: number, height: number): Box {
  const x = Math.max(0, left);
  const y = Math.max(0, top);
  return { x, y, width: Math.min(width, right) - x, height: Math.min(height, bottom) - y };
}

/** Small dogs also score as cats, only lower than they score as dogs. */
function looksMostLikeCat(output: Float32Array, classes: number): boolean {
  const cat = output[classes + CAT_CLASS]!;
  for (let i = classes; i < classes + CLASS_COUNT; i++) if (output[i]! > cat) return false;
  return true;
}

/** Turns the raw YOLOX grid into cat boxes, best score first. */
export function decodeCats(output: Float32Array, imageWidth: number, imageHeight: number): Detection[] {
  const scale = letterboxScale(imageWidth, imageHeight);
  const candidates: Detection[] = [];
  let offset = 0;
  for (const stride of STRIDES) {
    const cells = DETECTOR_SIZE / stride;
    for (let row = 0; row < cells; row++) {
      for (let column = 0; column < cells; column++, offset += VALUES_PER_ANCHOR) {
        const score = output[offset + 4]! * output[offset + 5 + CAT_CLASS]!;
        if (score < MIN_SCORE || !looksMostLikeCat(output, offset + 5)) continue;
        const centerX = ((output[offset]! + column) * stride) / scale;
        const centerY = ((output[offset + 1]! + row) * stride) / scale;
        const halfWidth = (Math.exp(output[offset + 2]!) * stride) / scale / 2;
        const halfHeight = (Math.exp(output[offset + 3]!) * stride) / scale / 2;
        const box = clampBox(
          centerX - halfWidth, centerY - halfHeight, centerX + halfWidth, centerY + halfHeight,
          imageWidth, imageHeight,
        );
        if (box.width > 0 && box.height > 0) candidates.push({ box, score });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const candidate of candidates) {
    if (kept.every((other) => overlap(other.box, candidate.box) < MAX_OVERLAP)) kept.push(candidate);
  }
  return kept;
}
