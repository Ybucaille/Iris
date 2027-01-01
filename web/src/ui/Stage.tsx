import type { RefObject } from 'react';
import type { Verdict } from '../engine/matcher';
import type { Box } from '../engine/types';
import { Frame } from './Frame';
import { around, fill, frameOnScreen, zoomOn } from './layout';
import { useScreenSize } from './useScreenSize';

export type View = { width: number; height: number } & ({ kind: 'photo'; url: string } | { kind: 'live' });

export interface Sighting {
  box: Box;
  verdict: Verdict;
}

interface Props {
  view: View;
  video: RefObject<HTMLVideoElement | null>;
  sightings: Sighting[];
}

export function nameOf(verdict: Verdict): string {
  if (verdict.kind === 'known') return verdict.best.name;
  if (verdict.kind === 'unsure') return `${verdict.best.name} ou ${verdict.rival.name} ?`;
  return 'Inconnu';
}

/** The photo or the camera, edge to edge. */
export function Stage({ view, video, sightings }: Props) {
  const screen = useScreenSize();
  const cats = sightings.length > 0 ? around(sightings.map((sighting) => sighting.box)) : null;
  const placed = view.kind === 'live' ? fill(view, screen) : zoomOn(cats, view, screen);

  return (
    <div className={`stage ${view.kind}`}>
      {view.kind === 'photo' && <img key={view.url} className="backdrop" src={view.url} alt="" />}
      <div className="media" style={{ left: placed.x, top: placed.y, width: placed.width, height: placed.height }}>
        <video ref={video} hidden={view.kind !== 'live'} playsInline muted />
        {view.kind === 'photo' && <img src={view.url} alt="Ce que voit Iris" />}
      </div>
      <div className="shade" />
      {sightings.map(({ box, verdict }, index) => (
        <Frame
          key={index}
          box={frameOnScreen(box, view, placed, screen)}
          known={verdict.kind === 'known'}
          // A single cat is named in large type by the title instead.
          label={sightings.length > 1 ? nameOf(verdict) : undefined}
        />
      ))}
    </div>
  );
}
