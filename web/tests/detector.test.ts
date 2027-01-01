import { describe, expect, it } from 'vitest';
import { decodeCats, overlap, toDetectorInput } from '../src/engine/detector';

const CAT = 15;
const DOG = 16;

interface Candidate {
  /** Raw model scores by class. 0 means a probability of one half. */
  logits: Record<number, number>;
  box: [centerX: number, centerY: number, width: number, height: number];
}

function decode(candidates: Candidate[], width = 200, height = 100) {
  const logits = new Float32Array(candidates.length * 80).fill(-10);
  candidates.forEach((candidate, index) => {
    for (const [classId, value] of Object.entries(candidate.logits)) logits[index * 80 + Number(classId)] = value;
  });
  return decodeCats(logits, new Float32Array(candidates.flatMap(({ box }) => box)), width, height);
}

describe('decodeCats', () => {
  it('converts boxes to image pixels and keeps them inside the image', () => {
    const [cat] = decode([{ logits: { [CAT]: 0 }, box: [0.75, 0.5, 1, 0.5] }]);
    expect(cat!.score).toBeCloseTo(0.5);
    expect(cat!.box).toEqual({ x: 50, y: 25, width: 150, height: 50 });
  });

  it('ignores weak detections', () => {
    expect(decode([{ logits: { [CAT]: -3 }, box: [0.5, 0.5, 0.2, 0.2] }])).toEqual([]);
  });

  it('does not take a dog for a cat', () => {
    expect(decode([{ logits: { [CAT]: 0, [DOG]: 1 }, box: [0.5, 0.5, 0.2, 0.2] }])).toEqual([]);
  });

  it('keeps one box per cat, best first', () => {
    const cats = decode([
      { logits: { [CAT]: 0 }, box: [0.3, 0.5, 0.4, 0.4] },
      { logits: { [CAT]: 1 }, box: [0.31, 0.5, 0.4, 0.4] },
      { logits: { [CAT]: 0.5 }, box: [0.8, 0.5, 0.2, 0.4] },
    ]);
    expect(cats.map((cat) => Math.round(cat.box.x))).toEqual([22, 140]);
  });
});

it('measures overlap', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  expect(overlap(box, box)).toBe(1);
  expect(overlap(box, { ...box, x: 5 })).toBe(0.5);
  expect(overlap(box, { x: 2, y: 2, width: 4, height: 4 })).toBe(1);
  expect(overlap(box, { ...box, x: 20 })).toBe(0);
});

it('splits pixels into colour planes between 0 and 1', () => {
  expect([...toDetectorInput(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]))]).toEqual([1, 0, 0, 1, 0, 0]);
});
