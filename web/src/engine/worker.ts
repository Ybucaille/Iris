import * as ort from 'onnxruntime-web/wasm';
import { DETECTOR_SIZE, decodeCats, toDetectorInput } from './detector';
import { EMBEDDER_SIZE, squareAround, summaryVector, toEmbedderInput } from './embedder';
import { fetchAll } from './download';
import type { Request, Response } from './protocol';
import type { Analysis, Box, SeenCat } from './types';

const THUMBNAIL_SIZE = 160;
const MAX_CATS = 4;

// Static hosts such as GitHub Pages do not send the headers that WASM threads need.
ort.env.wasm.numThreads = 1;

let detector: ort.InferenceSession;
let embedder: ort.InferenceSession;

function context(width: number, height = width): OffscreenCanvasRenderingContext2D {
  const result = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
  result.imageSmoothingQuality = 'high';
  return result;
}

const detectorCanvas = context(DETECTOR_SIZE);
const embedderCanvas = context(EMBEDDER_SIZE);

async function load(baseUrl: string): Promise<void> {
  const [detectorModel, embedderModel] = await fetchAll(
    [`${baseUrl}models/dfine_nano_q8.onnx`, `${baseUrl}models/dinov2_small_q8.onnx`],
    (loaded, total) => send({ type: 'progress', loaded, total }),
  );
  detector = await ort.InferenceSession.create(detectorModel!);
  embedder = await ort.InferenceSession.create(embedderModel!);
}

async function detect(image: ImageBitmap) {
  detectorCanvas.drawImage(image, 0, 0, DETECTOR_SIZE, DETECTOR_SIZE);
  const { data } = detectorCanvas.getImageData(0, 0, DETECTOR_SIZE, DETECTOR_SIZE);
  const pixels = new ort.Tensor('float32', toDetectorInput(data), [1, 3, DETECTOR_SIZE, DETECTOR_SIZE]);
  const { logits, pred_boxes: boxes } = await detector.run({ pixel_values: pixels });
  return decodeCats(logits!.data as Float32Array, boxes!.data as Float32Array, image.width, image.height);
}

function drawCrop(target: OffscreenCanvasRenderingContext2D, image: ImageBitmap, box: Box, size: number): void {
  const region = squareAround(box);
  const scale = size / region.width;
  target.fillStyle = 'rgb(124,116,104)';
  target.fillRect(0, 0, size, size);
  target.drawImage(image, -region.x * scale, -region.y * scale, image.width * scale, image.height * scale);
}

/** Fingerprints a cat, or its mirror image: facing left, it should still match itself facing right. */
async function embed(image: ImageBitmap, box: Box, mirrored = false): Promise<Float32Array> {
  embedderCanvas.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? EMBEDDER_SIZE : 0, 0);
  drawCrop(embedderCanvas, image, box, EMBEDDER_SIZE);
  const { data } = embedderCanvas.getImageData(0, 0, EMBEDDER_SIZE, EMBEDDER_SIZE);
  const pixels = new ort.Tensor('float32', toEmbedderInput(data), [1, 3, EMBEDDER_SIZE, EMBEDDER_SIZE]);
  const { last_hidden_state: hidden } = await embedder.run({ pixel_values: pixels });
  return summaryVector(hidden!.data as Float32Array, hidden!.dims[2]!);
}

function thumbnail(image: ImageBitmap, box: Box): Promise<Blob> {
  const region = squareAround(box);
  const side = Math.min(region.width, image.width, image.height);
  const x = Math.min(Math.max(0, region.x), image.width - side);
  const y = Math.min(Math.max(0, region.y), image.height - side);
  const canvas = context(THUMBNAIL_SIZE);
  canvas.drawImage(image, x, y, side, side, 0, 0, THUMBNAIL_SIZE, THUMBNAIL_SIZE);
  return canvas.canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
}

async function analyse(image: ImageBitmap, toLearn: boolean): Promise<Analysis> {
  const start = performance.now();
  const detections = (await detect(image)).slice(0, MAX_CATS);
  const detected = performance.now();
  const cats: SeenCat[] = [];
  for (const detection of detections) cats.push({ ...detection, embedding: await embed(image, detection.box) });
  const embedded = performance.now();
  if (toLearn) {
    for (const cat of cats) {
      cat.mirrored = await embed(image, cat.box, true);
      cat.thumbnail = await thumbnail(image, cat.box);
    }
  }
  return { cats, detectionMs: detected - start, embeddingMs: embedded - detected };
}

function send(message: Response): void {
  self.postMessage(message);
}

// ONNX sessions cannot run twice at once, so requests are handled one after the other.
let queue = Promise.resolve();

async function handle(request: Request): Promise<void> {
  try {
    if (request.type === 'load') {
      await load(request.baseUrl);
      send({ type: 'done', id: request.id, result: null });
    } else {
      const result = await analyse(request.image, request.toLearn);
      send({ type: 'done', id: request.id, result });
    }
  } catch (error) {
    send({ type: 'failed', id: request.id, message: error instanceof Error ? error.message : String(error) });
  } finally {
    if (request.type === 'analyse') request.image.close();
  }
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  queue = queue.then(() => handle(data));
};
