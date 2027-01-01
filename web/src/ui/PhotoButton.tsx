import { Icon } from './Icon';

interface Props {
  label: string;
  multiple?: boolean;
  onPhotos: (files: File[]) => void;
}

export function PhotoButton({ label, multiple, onPhotos }: Props) {
  return (
    <label className="tile" title={label}>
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
      <Icon name="photo" />
    </label>
  );
}
