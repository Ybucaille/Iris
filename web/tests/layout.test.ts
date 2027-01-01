import { describe, expect, it } from 'vitest';
import { around, fill, frameOnScreen, zoomOn } from '../src/ui/layout';

const screen = { width: 1000, height: 600 };

it('groups several cats', () => {
  const boxes = [{ x: 10, y: 20, width: 10, height: 10 }, { x: 50, y: 5, width: 20, height: 10 }];
  expect(around(boxes)).toEqual({ x: 10, y: 5, width: 60, height: 25 });
});

it('fills the screen with the camera', () => {
  expect(fill({ width: 400, height: 300 }, screen)).toEqual({ x: 0, y: -75, width: 1000, height: 750 });
});

describe('zoomOn', () => {
  it('shows the whole photo before any cat is found', () => {
    expect(zoomOn(null, { width: 500, height: 1000 }, screen)).toEqual({ x: 350, y: 0, width: 300, height: 600 });
  });

  it('fills the screen when the cat is small, and follows it to the edge', () => {
    const placed = zoomOn({ x: 0, y: 900, width: 50, height: 50 }, { width: 1000, height: 1000 }, screen);
    expect(placed).toEqual({ x: 0, y: -400, width: 1000, height: 1000 });
  });

  it('keeps the head in view when the cat is taller than the screen', () => {
    const placed = zoomOn({ x: 100, y: 200, width: 800, height: 800 }, { width: 1000, height: 1000 }, screen);
    expect(placed).toEqual({ x: 0, y: -164, width: 1000, height: 1000 });
  });

  it('does not crop cats on the sides', () => {
    const cats = { x: 0, y: 0, width: 2000, height: 500 };
    expect(zoomOn(cats, { width: 2000, height: 1000 }, screen).width).toBe(1000);
  });
});

it('frames the part of the cat above the title', () => {
  const image = { width: 1000, height: 1000 };
  const placed = { x: 0, y: -100, width: 1000, height: 1000 };
  expect(frameOnScreen({ x: 200, y: 150, width: 300, height: 800 }, image, placed, screen))
    .toEqual({ x: 200, y: 50, width: 300, height: 310 });
});
