import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Name read by screen readers, for buttons that only show an icon. */
  label?: string;
  multiple?: boolean;
  className?: string;
  onPhotos: (files: File[]) => void;
}

export function PhotoButton({ children, label, multiple, className = 'button', onPhotos }: Props) {
  return (
    <label className={className} title={label}>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        aria-label={label}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ''; // The same file can be picked again.
          if (files.length > 0) onPhotos(files);
        }}
      />
      {children}
    </label>
  );
}
