import type { ReactNode, RefObject } from 'react';
import type { Verdict } from '../engine/matcher';
import type { Box } from '../engine/types';
import { Frame } from './Frame';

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
  video: RefObject<HTMLVideoElement | null>;
  /** Null while the image is still being analysed. */
  sightings: Sighting[] | null;
  /** Shown until there is something to look at. */
  children: ReactNode;
}

function label(verdict: Verdict): string {
  if (verdict.kind === 'known') return verdict.best.name;
  if (verdict.kind === 'unsure') return `${verdict.best.name} ou ${verdict.rival.name} ?`;
  return 'Chat inconnu';
}

export function Stage({ view, video, sightings, children }: Props) {
  const idle = view.kind === 'idle';
  return (
    <div className="stage">
      {idle && children}
      <div
        className="media"
        hidden={idle}
        style={idle ? undefined : { '--ratio': view.width / view.height } as React.CSSProperties}
      >
        <video ref={video} hidden={view.kind !== 'live'} playsInline muted />
        {view.kind === 'photo' && <img src={view.url} alt="Photo montrée à Iris" />}
        {!idle &&
          sightings?.map(({ box, verdict }, index) => (
            <Frame
              key={index}
              known={verdict.kind === 'known'}
              label={label(verdict)}
              left={box.x / view.width}
              top={box.y / view.height}
              width={box.width / view.width}
              height={box.height / view.height}
            />
          ))}
      </div>
    </div>
  );
}
