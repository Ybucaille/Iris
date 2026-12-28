/** Bounding box in source-image pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Detection {
  box: Box;
  score: number;
}

/** A cat found in an image, with the fingerprint used to recognise it. */
export interface SeenCat extends Detection {
  embedding: Float32Array;
  /** Only computed when the photo is used to learn a cat. */
  mirrored?: Float32Array;
  thumbnail?: Blob;
}

export interface Analysis {
  cats: SeenCat[];
  detectionMs: number;
  embeddingMs: number;
}

export interface Sample {
  id: string;
  thumbnail: Blob;
  embedding: Float32Array;
  mirrored: Float32Array;
}

export interface KnownCat {
  id: string;
  name: string;
  samples: Sample[];
}
