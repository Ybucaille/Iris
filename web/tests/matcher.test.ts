import { describe, expect, it } from 'vitest';
import { normalize } from '../src/engine/embedder';
import { identify } from '../src/engine/matcher';
import type { KnownCat } from '../src/engine/types';

const vector = (...values: number[]) => normalize(new Float32Array(values));
const cat = (name: string, ...embeddings: Float32Array[]): KnownCat => ({
  id: name,
  name,
  samples: embeddings.map((embedding, index) => ({ id: String(index), embedding, mirrored: embedding, thumbnail: new Blob() })),
});

describe('identify', () => {
  const mao = cat('Mao', vector(1, 0, 0), vector(1, 0.1, 0));
  const pupuce = cat('Pupuce', vector(0, 1, 0), vector(0.1, 1, 0));

  it('recognises the closest cat', () => {
    const verdict = identify(vector(1, 0.05, 0), [pupuce, mao]);
    expect(verdict).toMatchObject({ kind: 'known', best: { name: 'Mao' } });
  });

  it('admits when it has never seen the cat', () => {
    expect(identify(vector(0, 0, 1), [mao, pupuce]).kind).toBe('unknown');
  });

  it('hesitates between two cats that are equally close', () => {
    expect(identify(vector(1, 1, 0), [mao, pupuce]).kind).toBe('unsure');
  });

  it('is not thrown off by one bad photo', () => {
    const mislabelled = cat('Mao', vector(1, 0, 0), vector(1, 0.1, 0), vector(0, 0, 1));
    expect(identify(vector(1, 0, 0), [mislabelled]).kind).toBe('known');
  });

  it('skips cats without photos', () => {
    expect(identify(vector(1, 0, 0), [cat('Anthares')])).toEqual({ kind: 'unknown', scores: [] });
  });
});
