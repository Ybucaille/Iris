import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  multiple?: boolean;
  className?: string;
  onPhotos: (files: File[]) => void;
}

export function PhotoButton({ children, multiple, className = '', onPhotos }: Props) {
  return (
    <label className={`button ${className}`}>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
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
