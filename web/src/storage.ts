import type { KnownCat } from './engine/types';

// Photos and fingerprints stay in this browser. Nothing is ever uploaded.
const STORE = 'state';
const KEY = 'cats';

function asPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function open(): Promise<IDBDatabase> {
  const request = indexedDB.open('iris', 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  return asPromise(request);
}

export async function loadCats(): Promise<KnownCat[]> {
  const database = await open();
  return (await asPromise(database.transaction(STORE).objectStore(STORE).get(KEY))) ?? [];
}

export async function saveCats(cats: KnownCat[]): Promise<void> {
  const database = await open();
  await asPromise(database.transaction(STORE, 'readwrite').objectStore(STORE).put(cats, KEY));
}
