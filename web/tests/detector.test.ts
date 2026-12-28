import { describe, expect, it } from 'vitest';
import { DETECTOR_SIZE, decodeCats, overlap, toDetectorInput } from '../src/engine/detector';

const CAT = 15;
const DOG = 16;

function grid(...anchors: { index: number; classId: number; score: number; size: number }[]): Float32Array {
  const output = new Float32Array(3549 * 85);
  for (const { index, classId, score, size } of anchors) {
    output.set([0.5, 0.5, Math.log(size), Math.log(size), 1], index * 85);
    output[index * 85 + 5 + classId] = score;
  }
  return output;
}

describe('decodeCats', () => {
  it('maps grid cells back to source pixels', () => {
    // Row 10, column 10 of the stride-8 grid, in an image twice the detector size.
    const [cat] = decodeCats(grid({ index: 10 * 52 + 10, classId: CAT, score: 0.9, size: 4 }), DETECTOR_SIZE * 2, DETECTOR_SIZE * 2);
    expect(cat!.score).toBeCloseTo(0.9);
    expect(cat!.box.x).toBeCloseTo(136);
    expect(cat!.box.width).toBeCloseTo(64);
  });

  it('ignores other animals and weak detections', () => {
    const output = grid({ index: 530, classId: DOG, score: 0.9, size: 4 }, { index: 700, classId: CAT, score: 0.2, size: 4 });
    expect(decodeCats(output, 416, 416)).toEqual([]);
  });

  it('does not take a dog for a cat', () => {
    const output = grid({ index: 530, classId: CAT, score: 0.5, size: 4 });
    output[530 * 85 + 5 + DOG] = 0.7;
    expect(decodeCats(output, 416, 416)).toEqual([]);
  });

  it('keeps one box per cat', () => {
    const output = grid(
      { index: 530, classId: CAT, score: 0.8, size: 12 },
      { index: 531, classId: CAT, score: 0.9, size: 12 },
      { index: 40 * 52 + 40, classId: CAT, score: 0.7, size: 6 },
    );
    expect(decodeCats(output, 416, 416).map((cat) => Number(cat.score.toFixed(1)))).toEqual([0.9, 0.7]);
  });
});

it('measures overlap', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  expect(overlap(box, box)).toBe(1);
  expect(overlap(box, { ...box, x: 5 })).toBeCloseTo(1 / 3);
  expect(overlap(box, { ...box, x: 20 })).toBe(0);
});

it('feeds the detector in BGR order', () => {
  expect([...toDetectorInput(new Uint8ClampedArray([1, 2, 3, 255]))]).toEqual([3, 2, 1]);
});
