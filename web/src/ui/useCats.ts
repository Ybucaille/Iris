import { useEffect, useState } from 'react';
import type { KnownCat, Sample } from '../engine/types';
import { loadCats, saveCats } from '../storage';

/** The cats Iris knows, kept in the browser between visits. */
export function useCats() {
  const [cats, setCats] = useState<KnownCat[] | null>(null);

  useEffect(() => {
    // Private windows may refuse storage.
    loadCats().then(setCats, () => setCats([]));
  }, []);

  useEffect(() => {
    // A cat without a name or a photo is still being added.
    if (cats) saveCats(cats.filter((cat) => cat.name && cat.samples.length > 0)).catch(() => {});
  }, [cats]);

  const change = (update: (cats: KnownCat[]) => KnownCat[]) => setCats((current) => update(current ?? []));
  const changeCat = (id: string, update: (cat: KnownCat) => KnownCat) =>
    change((all) => all.map((cat) => (cat.id === id ? update(cat) : cat)));

  return {
    cats: cats ?? [],
    addCat: (name = ''): string => {
      const id = crypto.randomUUID();
      change((all) => [...all, { id, name, samples: [] }]);
      return id;
    },
    renameCat: (id: string, name: string) => changeCat(id, (cat) => ({ ...cat, name })),
    removeCat: (id: string) => change((all) => all.filter((cat) => cat.id !== id)),
    addSample: (id: string, sample: Sample) =>
      changeCat(id, (cat) => ({ ...cat, samples: [...cat.samples, sample] })),
    removeSample: (id: string, sampleId: string) =>
      changeCat(id, (cat) => ({ ...cat, samples: cat.samples.filter((sample) => sample.id !== sampleId) })),
  };
}
