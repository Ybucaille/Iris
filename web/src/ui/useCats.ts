import { useEffect, useState } from 'react';
import type { KnownCat, Sample } from '../engine/types';
import { loadCats, saveCats } from '../storage';

/** The cats Iris knows, kept in the browser between visits. */
export function useCats() {
  const [cats, setCats] = useState<KnownCat[] | null>(null);

  useEffect(() => {
    loadCats().then(setCats, () => setCats([])); // Private windows may refuse storage.
  }, []);

  useEffect(() => {
    if (cats) saveCats(cats).catch(() => {});
  }, [cats]);

  const change = (update: (cats: KnownCat[]) => KnownCat[]) => setCats((current) => update(current ?? []));
  const changeSamples = (catId: string, update: (samples: Sample[]) => Sample[]) =>
    change((all) => all.map((cat) => (cat.id === catId ? { ...cat, samples: update(cat.samples) } : cat)));

  return {
    cats: cats ?? [],
    addCat: (name: string): string => {
      const id = crypto.randomUUID();
      change((all) => [...all, { id, name, samples: [] }]);
      return id;
    },
    removeCat: (id: string) => change((all) => all.filter((cat) => cat.id !== id)),
    addSample: (catId: string, sample: Sample) => changeSamples(catId, (samples) => [...samples, sample]),
    removeSample: (catId: string, sampleId: string) =>
      changeSamples(catId, (samples) => samples.filter((sample) => sample.id !== sampleId)),
  };
}
