export type OnProgress = (loaded: number, total: number) => void;

/** Downloads several files at once and reports their combined progress. */
export async function fetchAll(urls: string[], onProgress: OnProgress): Promise<Uint8Array[]> {
  const responses = await Promise.all(urls.map((url) => fetch(url)));
  for (const response of responses) {
    // A dev server or static host may answer a missing file with an HTML page.
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
      throw new Error(`Modèle introuvable : ${response.url}`);
    }
  }
  const total = responses.reduce((sum, response) => sum + Number(response.headers.get('content-length') ?? 0), 0);
  let loaded = 0;
  return Promise.all(
    responses.map(async (response) => {
      const chunks: Uint8Array[] = [];
      const reader = response.body!.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.length;
        onProgress(loaded, total);
      }
      return new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer());
    }),
  );
}
