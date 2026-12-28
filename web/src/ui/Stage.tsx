import type { RefObject } from 'react';
import type { Verdict } from '../engine/matcher';
import type { Box } from '../engine/types';
import { Eye } from './Eye';
import type { EngineState } from './useEngine';

export type View =
  | { kind: 'idle' }
  | { kind: 'photo'; url: string; width: number; height: number }
  | { kind: 'live'; width: number; height: number };

export interface Sighting {
  box: Box;
  verdict: Verdict;
}

interface Props {
  view: View;
  engine: EngineState;
  video: RefObject<HTMLVideoElement | null>;
  /** Null while the image is still being analysed. */
  sightings: Sighting[] | null;
}

function label(verdict: Verdict): string {
  if (verdict.kind === 'known') return verdict.best.name;
  if (verdict.kind === 'unsure') return `${verdict.best.name} ou ${verdict.rival.name} ?`;
  return 'Chat inconnu';
}

function status(engine: EngineState, sightings: Sighting[] | null): string | null {
  if (engine.kind === 'loading') return `Iris ouvre l'œil… ${Math.round(engine.progress * 100)} %`;
  if (engine.kind === 'failed') return `Iris n'a pas pu démarrer. ${engine.message}`;
  if (!sightings) return 'Iris regarde…';
  return sightings.length === 0 ? 'Aucun chat en vue' : null;
}

export function Stage({ view, engine, video, sightings }: Props) {
  const idle = view.kind === 'idle';
  const openness = engine.kind === 'loading' ? engine.progress * 0.8 : engine.kind === 'ready' ? 0.8 : 0;
  const message = idle && (engine.kind === 'asleep' || engine.kind === 'ready') ? null : status(engine, sightings);

  return (
    <div className="stage">
      {idle && <Eye openness={openness} />}
      <div
        className="media"
        hidden={idle}
        style={idle ? undefined : { '--ratio': view.width / view.height } as React.CSSProperties}
      >
        <video ref={video} hidden={view.kind !== 'live'} playsInline muted />
        {view.kind === 'photo' && <img src={view.url} alt="Photo montrée à Iris" />}
        {!idle &&
          sightings?.map(({ box, verdict }, index) => (
            <div
              key={index}
              className={`sighting ${verdict.kind}`}
              style={{
                left: `${(box.x / view.width) * 100}%`,
                top: `${(box.y / view.height) * 100}%`,
                width: `${(box.width / view.width) * 100}%`,
                height: `${(box.height / view.height) * 100}%`,
              }}
            >
              <span>{label(verdict)}</span>
            </div>
          ))}
      </div>
      <p className="stage-status" role="status">{message}</p>
    </div>
  );
}
