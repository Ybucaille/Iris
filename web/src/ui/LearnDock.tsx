import { useRef } from 'react';
import type { FormEvent } from 'react';
import type { KnownCat } from '../engine/types';
import { Icon } from './Icon';
import { PhotoButton } from './PhotoButton';
import { Thumbnail } from './Thumbnail';

/** Empty slots invite visitors to give this many photos. */
const SUGGESTED_PHOTOS = 4;

interface Props {
  cat: KnownCat;
  /** Photos still being analysed. */
  pending: number;
  live: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
  onPhotos: (files: File[]) => void;
  /** Opens the camera, or takes a picture when it is already open. */
  onCamera: () => void;
  onRemoveSample: (id: string) => void;
  onDone: () => void;
}

/** Controls to introduce a cat: its name and a few photos. */
export function LearnDock({ cat, pending, live, ...on }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const emptySlots = Math.max(0, SUGGESTED_PHOTOS - cat.samples.length - pending);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (cat.samples.length > 0 && !cat.name.trim()) input.current!.focus();
    else on.onDone();
  }

  return (
    <form className="dock learn" onSubmit={submit}>
      <input
        ref={input}
        className="name"
        value={cat.name}
        onChange={(event) => on.onRename(event.target.value)}
        maxLength={20}
        autoComplete="off"
        autoFocus={!cat.name}
        placeholder="Son nom"
        aria-label="Nom du chat"
      />
      <div className="tiles">
        {cat.samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className="tile removable"
            onClick={() => on.onRemoveSample(sample.id)}
            aria-label="Retirer cette photo"
            title="Retirer"
          >
            <Thumbnail sample={sample} />
            <Icon name="close" />
          </button>
        ))}
        {Array.from({ length: pending }, (_, index) => <span key={`pending-${index}`} className="tile pending" />)}
        {Array.from({ length: emptySlots }, (_, index) => <span key={`empty-${index}`} className="tile slot" />)}
      </div>
      <div className="actions">
        <PhotoButton multiple label="Ajouter des photos" onPhotos={on.onPhotos} />
        <button
          type="button"
          className="tile accent"
          onClick={on.onCamera}
          aria-label={live ? 'Prendre une photo' : 'Ouvrir la caméra'}
          title={live ? 'Prendre une photo' : 'Ouvrir la caméra'}
        >
          <Icon name="camera" />
        </button>
        <button type="button" className="tile" onClick={on.onRemove} aria-label="Oublier ce chat" title="Oublier">
          <Icon name="trash" />
        </button>
        <button type="submit" className="tile" aria-label="Terminer" title="Terminer">
          <Icon name="check" />
        </button>
      </div>
    </form>
  );
}
