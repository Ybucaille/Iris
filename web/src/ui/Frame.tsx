interface Props {
  label: string;
  known: boolean;
  /** Position and size, as fractions of the image. */
  left: number;
  top: number;
  width: number;
  height: number;
}

const percent = (fraction: number) => `${fraction * 100}%`;

/** Frame drawn around a cat, with its name. */
export function Frame({ label, known, left, top, width, height }: Props) {
  return (
    <div
      className={known ? 'frame known' : 'frame'}
      style={{ left: percent(left), top: percent(top), width: percent(width), height: percent(height) }}
    >
      <span>{label}</span>
    </div>
  );
}
