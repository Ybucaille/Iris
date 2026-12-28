import { useEffect, useState } from 'react';
import { MIN_SIMILARITY } from '../engine/matcher';
import type { KnownCat, Sample } from '../engine/types';
import { PhotoButton } from './PhotoButton';

interface Props {
  cat: KnownCat;
  /** Similarity with the cat on stage, when there is one. */
  similarity?: number;
  recognised: boolean;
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
    <button className="thumbnail" onClick={onRemove} aria-label={`Retirer cette photo de ${name}`} title="Retirer">
      {url && <img src={url} alt="" />}
    </button>
  );
}

export function CatCard({ cat, similarity, recognised, canCapture, ...on }: Props) {
  return (
    <li className={recognised ? 'cat recognised' : 'cat'}>
      <div className="cat-title">
        <h3>{cat.name}</h3>
        <button className="quiet" onClick={on.onRemove} aria-label={`Oublier ${cat.name}`}>Oublier</button>
      </div>
      {cat.samples.length > 0 && (
        <div className="thumbnails">
          {cat.samples.map((sample) => (
            <Thumbnail key={sample.id} sample={sample} name={cat.name} onRemove={() => on.onRemoveSample(sample.id)} />
          ))}
        </div>
      )}
      {similarity !== undefined && (
        <div className="similarity">
          <span>Ressemblance</span>
          <div className="meter" style={{ '--threshold': MIN_SIMILARITY } as React.CSSProperties}>
            <div style={{ transform: `scaleX(${Math.max(0, similarity)})` }} />
          </div>
          <output>{Math.round(Math.max(0, similarity) * 100)}</output>
        </div>
      )}
      <div className="cat-actions">
        <PhotoButton multiple onPhotos={on.onPhotos}>Ajouter des photos</PhotoButton>
        {canCapture && <button onClick={on.onCapture}>Capturer</button>}
      </div>
    </li>
  );
}
