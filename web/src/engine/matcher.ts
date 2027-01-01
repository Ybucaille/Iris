import type { KnownCat } from './types';

/** Below this similarity, Iris says it does not know the cat. Measured in docs/WEB_DEMO.md. */
export const MIN_SIMILARITY = 0.57;
/** Two cats closer than this are too similar to call. */
export const MIN_LEAD = 0.03;
const VOTES = 2;

export interface CatScore {
  id: string;
  name: string;
  similarity: number;
}

export type Verdict =
  | { kind: 'known'; best: CatScore; scores: CatScore[] }
  | { kind: 'unsure'; best: CatScore; rival: CatScore; scores: CatScore[] }
  | { kind: 'unknown'; scores: CatScore[] };

/** Cosine similarity. Both vectors are already unit length. */
export function similarity(a: Float32Array, b: Float32Array): number {
  let total = 0;
  for (let i = 0; i < a.length; i++) total += a[i]! * b[i]!;
  return total;
}

/** Averages the closest photos: one lucky match weighs less, one bad photo does no harm. */
function scoreCat(cat: KnownCat, embedding: Float32Array): CatScore {
  const closest = cat.samples
    .map((sample) => Math.max(similarity(sample.embedding, embedding), similarity(sample.mirrored, embedding)))
    .sort((a, b) => b - a)
    .slice(0, VOTES);
  return { id: cat.id, name: cat.name, similarity: closest.reduce((sum, value) => sum + value, 0) / closest.length };
}

export function identify(embedding: Float32Array, cats: KnownCat[]): Verdict {
  const scores = cats
    .filter((cat) => cat.samples.length > 0)
    .map((cat) => scoreCat(cat, embedding))
    .sort((a, b) => b.similarity - a.similarity);
  const [best, rival] = scores;
  if (!best || best.similarity < MIN_SIMILARITY) return { kind: 'unknown', scores };
  if (rival && best.similarity - rival.similarity < MIN_LEAD) return { kind: 'unsure', best, rival, scores };
  return { kind: 'known', best, scores };
}
