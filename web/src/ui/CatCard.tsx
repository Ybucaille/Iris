import { useEffect, useState } from 'react';
import type { KnownCat, Sample } from '../engine/types';
import { Icon } from './Icon';
import { PhotoButton } from './PhotoButton';

/** Empty slots invite visitors to add this many photos. */
const SUGGESTED_PHOTOS = 4;

interface Props {
  cat: KnownCat;
  /** Similarity with the cat on stage, when there is one. */
  similarity?: number;
  recognised: boolean;
  learning: boolean;
  canCapture: boolean;
  onPhotos: (files: File[]) => void;
  onCapture: () => void;
  onRemove: () => void;
  onRemoveSample: (id: string) => void;
}

function Thumbnail({ sample, name, onRemove }: { sample: Sample; name: string; onRemove: () => void }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const created = URL.createObjectURL(sample.thumbnail);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [sample.thumbnail]);
  return (
    <button className="tile photo" onClick={onRemove} aria-label={`Retirer cette photo de ${name}`} title="Retirer">
      {url && <img src={url} alt="" />}
      <Icon name="close" />
    </button>
  );
}

export function CatCard({ cat, similarity, recognised, learning, canCapture, ...on }: Props) {
  const buttons = canCapture ? 2 : 1;
  const emptySlots = Math.max(0, SUGGESTED_PHOTOS - cat.samples.length - buttons);
  return (
    <li className={recognised ? 'cat recognised' : 'cat'}>
      <div className="cat-title">
        <h2>{cat.name}</h2>
        <button className="bare" onClick={on.onRemove} aria-label={`Oublier ${cat.name}`} title="Oublier">
          <Icon name="close" />
        </button>
      </div>
      <div className="tiles">
        {cat.samples.map((sample) => (
          <Thumbnail key={sample.id} sample={sample} name={cat.name} onRemove={() => on.onRemoveSample(sample.id)} />
        ))}
        <PhotoButton
          multiple
          className={learning ? 'tile add busy' : 'tile add'}
          label={`Ajouter des photos de ${cat.name}`}
          onPhotos={on.onPhotos}
        >
          <Icon name="plus" />
        </PhotoButton>
        {canCapture && (
          <button className="tile add" onClick={on.onCapture} aria-label={`Capturer ${cat.name}`} title="Capturer">
            <Icon name="camera" />
          </button>
        )}
        {Array.from({ length: emptySlots }, (_, index) => <span key={index} className="tile empty" />)}
      </div>
      {similarity !== undefined && (
        <div
          className="meter"
          role="meter"
          aria-label={`Ressemblance avec ${cat.name}`}
          aria-valuenow={Math.round(similarity * 100)}
        >
          <div style={{ transform: `scaleX(${Math.max(0, similarity)})` }} />
        </div>
      )}
    </li>
  );
}
