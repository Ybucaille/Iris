// Downloads the models served with the site. Revisions and hashes are pinned.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const MODELS = [
  {
    file: 'dfine_nano_q8.onnx',
    url: 'https://huggingface.co/onnx-community/dfine_n_coco-ONNX/resolve/380d2839c327efaf65dd0fe0c2c10ab7fadd5473/onnx/model_quantized.onnx',
    sha256: 'b0bcdf85d995aa3a553008227b681a03c4fe5c1c51b399b390350c8ff73f9eed',
  },
  {
    file: 'dinov2_small_q8.onnx',
    url: 'https://huggingface.co/onnx-community/dinov2-small/resolve/8b1f705a3a7f6f062f6bdd21986c1583d3ef105d/onnx/model_quantized.onnx',
    sha256: 'c179f8f7f592449c4c1bca4cd124a7538021428c5ffb89afde9503935b197efb',
  },
];

const folder = new URL('../public/models/', import.meta.url);
const hash = (data) => createHash('sha256').update(data).digest('hex');

await mkdir(folder, { recursive: true });
for (const { file, url, sha256 } of MODELS) {
  const target = new URL(file, folder);
  const existing = await readFile(target).catch(() => null);
  if (existing && hash(existing) === sha256) {
    console.log(`${file}: up to date`);
    continue;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (hash(data) !== sha256) throw new Error(`${file}: unexpected content`);
  await writeFile(target, data);
  console.log(`${file}: ${(data.length / 1e6).toFixed(1)} MB`);
}
