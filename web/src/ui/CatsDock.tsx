import type { KnownCat } from '../engine/types';
import { Icon } from './Icon';
import { PhotoButton } from './PhotoButton';
import { Thumbnail } from './Thumbnail';

interface Props {
  cats: KnownCat[];
  recognisedId?: string;
  live: boolean;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onTrySamples: () => void;
  onPhoto: (file: File) => void;
  onToggleCamera: () => void;
}

/** Everyday controls: the cats Iris knows, then what to show her. */
export function CatsDock({ cats, recognisedId, live, ...on }: Props) {
  return (
    <div className="dock">
      {cats.length === 0 ? (
        <div className="group">
          <button className="tile wide" onClick={on.onAdd}>Mon chat</button>
          <button className="tile wide" onClick={on.onTrySamples}>Essayer</button>
        </div>
      ) : (
        <div className="group">
          <div className="tiles">
            {cats.map((cat) => (
              <button
                key={cat.id}
                className={cat.id === recognisedId ? 'tile recognised' : 'tile'}
                onClick={() => on.onEdit(cat.id)}
                aria-label={`Modifier ${cat.name}`}
                title={cat.name}
              >
                {cat.samples[0] && <Thumbnail sample={cat.samples[0]} />}
              </button>
            ))}
          </div>
          <button className="tile" onClick={on.onAdd} aria-label="Ajouter un chat" title="Ajouter un chat">
            <Icon name="plus" />
          </button>
        </div>
      )}
      <div className="actions">
        <PhotoButton label="Montrer une photo" onPhotos={([file]) => on.onPhoto(file!)} />
        <button
          className="tile accent"
          onClick={on.onToggleCamera}
          aria-label={live ? 'Fermer la caméra' : 'Ouvrir la caméra'}
          title={live ? 'Fermer la caméra' : 'Ouvrir la caméra'}
        >
          <Icon name={live ? 'close' : 'camera'} />
        </button>
      </div>
    </div>
  );
}
