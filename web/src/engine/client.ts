import type { OnProgress } from './download';
import type { Request, Response } from './protocol';
import type { Analysis } from './types';

interface Pending {
  resolve: (result: Analysis | null) => void;
  reject: (error: Error) => void;
}

/** Main-thread handle on the worker that runs the models. */
export class Engine {
  private readonly worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private readonly pending = new Map<number, Pending>();
  private nextId = 0;
  private onProgress: OnProgress = () => {};

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.type === 'progress') return this.onProgress(data.loaded, data.total);
      const pending = this.pending.get(data.id);
      this.pending.delete(data.id);
      if (data.type === 'done') pending?.resolve(data.result);
      else pending?.reject(new Error(data.message));
    };
    this.worker.onerror = (event) => {
      for (const { reject } of this.pending.values()) reject(new Error(event.message));
      this.pending.clear();
    };
  }

  async load(onProgress: OnProgress): Promise<void> {
    this.onProgress = onProgress;
    await this.request({ type: 'load', id: this.nextId++, baseUrl: new URL('./', document.baseURI).href });
  }

  /** Takes ownership of the image. */
  async analyse(image: ImageBitmap, options: { withThumbnails?: boolean } = {}): Promise<Analysis> {
    const { withThumbnails = false } = options;
    return (await this.request({ type: 'analyse', id: this.nextId++, image, withThumbnails }, [image]))!;
  }

  private request(message: Request, transfer: Transferable[] = []): Promise<Analysis | null> {
    return new Promise((resolve, reject) => {
      this.pending.set(message.id, { resolve, reject });
      this.worker.postMessage(message, transfer);
    });
  }
}
