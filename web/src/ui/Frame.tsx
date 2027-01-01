import type { Box } from '../engine/types';

interface Props {
  /** In screen pixels. */
  box: Box;
  known: boolean;
  label?: string;
}

/** Viewfinder corners around a cat. */
export function Frame({ box, known, label }: Props) {
  return (
    <div
      className={known ? 'frame known' : 'frame'}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
    >
      <i /><i /><i /><i />
      {label && <span>{label}</span>}
    </div>
  );
}
