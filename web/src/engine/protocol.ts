import type { Analysis } from './types';

export type Request =
  | { type: 'load'; id: number; baseUrl: string }
  | { type: 'analyse'; id: number; image: ImageBitmap; withThumbnails: boolean };

export type Response =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'done'; id: number; result: Analysis | null }
  | { type: 'failed'; id: number; message: string };
